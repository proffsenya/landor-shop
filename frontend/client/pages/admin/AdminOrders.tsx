"use client";

import { useState, useEffect } from "react";
import { useNavigate } from "@/lib/navigation";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminHeader from "@/components/admin/AdminHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Eye, ChevronLeft, ChevronRight, Edit2, Save, X } from "lucide-react";
import { checkAdminAccess, getAdminToken } from "@/utils/adminAuth";
import { initNotifications } from "@/utils/notifications";
import { formatPhone, formatWeight } from "@/utils/formatting";
import { safeError, safeWarn } from "@/utils/logger";
import { ToastMotion } from "@/utils/PageAnimations";
import { handleApiError } from "@/utils/errorMessages";

export default function AdminOrders() {
  const navigate = useNavigate();
  const [isSuperUser, setIsSuperUser] = useState(false);
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderDetails, setOrderDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "success", show: false });
  const [showUnpaidOnly, setShowUnpaidOnly] = useState(false);
  
  // Пагинация
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  useEffect(() => {
    const { isStaff: staff, isSuperUser: superUser, hasAccess } = checkAdminAccess();

    if (!hasAccess) {
      navigate("/admin/login");
      return;
    }

    setIsSuperUser(superUser);
    loadOrders();

    // Инициализируем систему уведомлений
    const adminToken = getAdminToken();
    let cleanupNotifications = null;
    if (adminToken && (staff || superUser)) {
      initNotifications(adminToken, staff, superUser).then((cleanup) => {
        cleanupNotifications = cleanup;
      }).catch((e) => {
        safeError("Error initializing notifications:", e);
      });
    }

    // Cleanup при размонтировании
    return () => {
      if (cleanupNotifications) {
        cleanupNotifications();
      }
    };
  }, [navigate]);

  const showToast = (message, type = "success") => {
    setToast({ message, type, show: true });
    setTimeout(() => setToast({ message: "", type: "success", show: false }), 3000);
  };

  // Вычисляем отображаемые заказы для текущей страницы
  const filteredOrders = showUnpaidOnly 
    ? orders.filter(order => {
        const paymentStatus = order.paymentStatus || order.payment_status;
        const cleanStatus = String(paymentStatus || "").toLowerCase().trim().replace(/^["']|["']$/g, '');
        return cleanStatus === "unpaid" || cleanStatus === "не оплачен";
      })
    : orders;
  
  const totalPages = Math.ceil(filteredOrders.length / pageSize);
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const displayedOrders = filteredOrders.slice(startIndex, endIndex);

  // Сбрасываем страницу при изменении списка заказов или фильтра
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(1);
    }
  }, [filteredOrders.length, currentPage, totalPages]);

  const loadOrders = async () => {
    try {
      const adminToken = getAdminToken();
      const res = await fetch("/api/orders", {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      if (res.ok) {
        const data = await res.json();
        const ordersList = Array.isArray(data) ? data : [];
        // Нормализуем статусы заказов при загрузке
        const normalizedOrders = ordersList.map(order => {
          let status = order.orderStatus;
          
          // Если статус - это объект, извлекаем значение
          if (status && typeof status === 'object') {
            status = status.orderStatus || status.status || null;
          }
          
          // Если статус - это строка, очищаем от кавычек
          if (status && typeof status === 'string') {
            status = status.trim().replace(/^["']|["']$/g, '');
          }
          
          return {
            ...order,
            orderStatus: status || order.orderStatus
          };
        });
        
        // Сортируем заказы: новые сверху (по дате создания или ID)
        const sortedOrders = normalizedOrders.sort((a, b) => {
          // Сначала пробуем по дате создания
          if (a.createdAt && b.createdAt) {
            return Date.parse(b.createdAt) - Date.parse(a.createdAt);
          }
          // Если даты нет, сортируем по ID (больший ID = новее)
          return (b.id || 0) - (a.id || 0);
        });
        
        setOrders(sortedOrders);
      } else {
        safeError("Failed to load orders:", res.status);
      }
    } catch (e) {
      safeError("Error loading orders:", e);
    } finally {
      setLoading(false);
    }
  };

  // Функция форматирования ФИО клиента
  const formatCustomerName = (customerSnapshot) => {
    if (!customerSnapshot) return "-";
    const parts = [];
    if (customerSnapshot.last_name) parts.push(customerSnapshot.last_name);
    if (customerSnapshot.first_name) parts.push(customerSnapshot.first_name);
    if (customerSnapshot.middle_name) parts.push(customerSnapshot.middle_name);
    return parts.length > 0 ? parts.join(" ") : "-";
  };

  // Функция перевода статуса заказа на русский
  const formatOrderStatus = (status) => {
    if (!status) return "-";
    
    // Если статус - это объект, извлекаем значение
    let cleanStatus = status;
    if (typeof status === 'object' && status !== null) {
      cleanStatus = status.orderStatus || status.status || String(status);
    }
    
    // Преобразуем в строку и убираем кавычки, если они есть
    cleanStatus = String(cleanStatus).trim();
    if (cleanStatus.startsWith('"') && cleanStatus.endsWith('"')) {
      cleanStatus = cleanStatus.slice(1, -1);
    }
    if (cleanStatus.startsWith("'") && cleanStatus.endsWith("'")) {
      cleanStatus = cleanStatus.slice(1, -1);
    }
    
    const normalizedStatus = cleanStatus.toLowerCase().trim();
    const statusMap = {
      created: "Создан",
      processing: "В обработке",
      shipped: "Отправлен",
      delivered: "Доставлен",
      cancelled: "Отменен",
    };
    
    const translated = statusMap[normalizedStatus];
    if (!translated) {
      safeWarn("[AdminOrders] Unknown order status:", status, "normalized:", normalizedStatus);
      return cleanStatus || "-"; // Возвращаем очищенный статус или "-", если не найден перевод
    }
    
    return translated;
  };

  // Форматирование статуса оплаты
  const formatPaymentStatus = (status) => {
    if (!status) return "-";
    
    // Убираем кавычки, если они есть
    let cleanStatus = String(status).trim();
    if (cleanStatus.startsWith('"') && cleanStatus.endsWith('"')) {
      cleanStatus = cleanStatus.slice(1, -1);
    }
    if (cleanStatus.startsWith("'") && cleanStatus.endsWith("'")) {
      cleanStatus = cleanStatus.slice(1, -1);
    }
    
    const normalizedStatus = cleanStatus.toLowerCase().trim();
    const statusMap = {
      paid: "Оплачен",
      refunded: "Возвращен",
      unpaid: "Не оплачен",
    };
    
    const translated = statusMap[normalizedStatus];
    return translated || cleanStatus || "-";
  };

  const loadUnpaidOrders = async () => {
    try {
      const adminToken = getAdminToken();
      const res = await fetch("/api/admin/payments/unpaid", {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      if (res.ok) {
        const data = await res.json();
        const ordersList = Array.isArray(data) ? data : [];
        // Нормализуем статусы заказов при загрузке
        const normalizedOrders = ordersList.map(order => {
          let status = order.orderStatus;
          
          // Если статус - это объект, извлекаем значение
          if (status && typeof status === 'object') {
            status = status.orderStatus || status.status || null;
          }
          
          // Если статус - это строка, очищаем от кавычек
          if (status && typeof status === 'string') {
            status = status.trim().replace(/^["']|["']$/g, '');
          }
          
          return {
            ...order,
            orderStatus: status || order.orderStatus
          };
        });
        
        // Сортируем заказы: новые сверху (по дате создания или ID)
        const sortedOrders = normalizedOrders.sort((a, b) => {
          // Сначала пробуем по дате создания
          if (a.createdAt && b.createdAt) {
            return Date.parse(b.createdAt) - Date.parse(a.createdAt);
          }
          // Если даты нет, сортируем по ID (больший ID = новее)
          return (b.id || 0) - (a.id || 0);
        });
        
        setOrders(sortedOrders);
      } else {
        safeError("Failed to load unpaid orders:", res.status);
        showToast("Ошибка при загрузке неоплаченных заказов", "error");
      }
    } catch (e) {
      safeError("Error loading unpaid orders:", e);
      showToast("Ошибка при загрузке неоплаченных заказов", "error");
    } finally {
      setLoading(false);
    }
  };

  const updateOrderStatus = async (orderId, newStatus) => {
    try {
      const adminToken = getAdminToken();
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(newStatus),
      });

      if (res.ok) {
        // Обновляем локальное состояние сразу для мгновенного отображения
        setOrders((prevOrders) =>
          prevOrders.map((order) =>
            order.id === orderId
              ? { ...order, orderStatus: newStatus }
              : order
          )
        );
        
        // Обновляем selectedOrder, если он открыт
        if (selectedOrder && selectedOrder.id === orderId) {
          setSelectedOrder({ ...selectedOrder, orderStatus: newStatus });
          // Перезагружаем детали заказа
          await loadOrderDetails(orderId);
        }
        
        // Отправляем событие для обновления профиля пользователя
        window.dispatchEvent(new CustomEvent("order:status-updated", {
          detail: { orderId, newStatus }
        }));
        
        showToast("Статус заказа успешно обновлен");
        
        // Перезагружаем заказы для синхронизации с сервером
        if (showUnpaidOnly) {
          loadUnpaidOrders();
        } else {
          loadOrders();
        }
      } else {
        const errorText = await res.text();
        showToast(`Ошибка при обновлении статуса: ${errorText || res.statusText}`, "error");
      }
    } catch (e) {
      safeError("Error updating order status:", e);
      showToast("Ошибка при обновлении статуса", "error");
    }
  };

  const loadOrderDetails = async (orderId) => {
    try {
      setLoadingDetails(true);
      const adminToken = getAdminToken();
      const res = await fetch(`/api/admin/payments/${orderId}/details`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      if (res.ok) {
        const data = await res.json();
        setOrderDetails(data);
      } else {
        safeError("Failed to load order details:", res.status);
        showToast("Ошибка при загрузке деталей заказа", "error");
      }
    } catch (e) {
      safeError("Error loading order details:", e);
      showToast("Ошибка при загрузке деталей заказа", "error");
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleOrderClick = async (order) => {
    setSelectedOrder(order);
    setOrderDetails(null); // Сбрасываем предыдущие детали
    await loadOrderDetails(order.id);
  };

  const confirmPayment = async (orderId, amount, paymentMethod) => {
    try {
      const adminToken = getAdminToken();
      const res = await fetch(`/api/admin/payments/${orderId}/confirm`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          orderId: orderId,
          amount: amount,
          paymentMethod: paymentMethod,
        }),
      });

      if (res.ok) {
        // Обновляем локальное состояние
        setOrders((prevOrders) =>
          prevOrders.map((order) =>
            order.id === orderId
              ? { ...order, paymentStatus: "paid" }
              : order
          )
        );
        
        // Обновляем selectedOrder, если он открыт
        if (selectedOrder && selectedOrder.id === orderId) {
          setSelectedOrder({ ...selectedOrder, paymentStatus: "paid" });
          // Перезагружаем детали заказа
          await loadOrderDetails(orderId);
        }
        
        showToast("Оплата успешно подтверждена");
        
        // Перезагружаем заказы для синхронизации с сервером
        if (showUnpaidOnly) {
          loadUnpaidOrders();
        } else {
          loadOrders();
        }
      } else {
        const errorText = await res.text();
        showToast(`Ошибка при подтверждении оплаты: ${errorText || res.statusText}`, "error");
      }
    } catch (e) {
      safeError("Error confirming payment:", e);
      showToast("Ошибка при подтверждении оплаты", "error");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#6F2A2B]"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <AdminHeader 
        isSuperUser={isSuperUser} 
        onMenuClick={() => setSidebarOpen(!sidebarOpen)}
      />
      <div className="flex">
        <AdminSidebar 
          isSuperUser={isSuperUser} 
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />
        <main className="flex-1 w-full p-4 sm:p-6 lg:p-8 lg:w-auto">
          <div className="max-w-[1600px] mx-auto">
            <div className="flex items-center justify-between mb-4 sm:mb-6">
              <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">Заказы</h1>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showUnpaidOnly}
                  onChange={(e) => {
                    setShowUnpaidOnly(e.target.checked);
                    setLoading(true);
                    if (e.target.checked) {
                      loadUnpaidOrders();
                    } else {
                      loadOrders();
                    }
                  }}
                  className="w-4 h-4 accent-[#6F2A2B]"
                />
                <span className="text-sm text-gray-700 sm:text-base">Только неоплаченные</span>
              </label>
            </div>

            {/* Десктопная таблица */}
            <div className="hidden overflow-hidden bg-white rounded-lg shadow lg:block">
              <div className="overflow-x-auto">
                <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                      <th className="px-3 py-3 text-xs font-medium text-left text-gray-500 uppercase sm:px-6">ID</th>
                      <th className="px-3 py-3 text-xs font-medium text-left text-gray-500 uppercase sm:px-6">Дата</th>
                      <th className="px-3 py-3 text-xs font-medium text-left text-gray-500 uppercase sm:px-6">Клиент</th>
                      <th className="px-3 py-3 text-xs font-medium text-left text-gray-500 uppercase sm:px-6">Сумма</th>
                      <th className="px-3 py-3 text-xs font-medium text-left text-gray-500 uppercase sm:px-6">Статус оплаты</th>
                      <th className="px-3 py-3 text-xs font-medium text-left text-gray-500 uppercase sm:px-6">Статус</th>
                      <th className="px-3 py-3 text-xs font-medium text-left text-gray-500 uppercase sm:px-6">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredOrders.length === 0 ? (
                    <tr>
                        <td colSpan={7} className="px-3 py-4 text-center text-gray-500 sm:px-6">
                        Нет заказов
                      </td>
                    </tr>
                  ) : (
                    displayedOrders.map((order) => (
                      <tr key={order.id} className="transition-colors hover:bg-gray-50">
                          <td className="px-3 py-4 text-sm text-gray-900 sm:px-6 whitespace-nowrap">#{order.id}</td>
                          <td className="px-3 py-4 text-sm text-gray-500 sm:px-6">
                          {new Date(order.createdAt).toLocaleString("ru-RU", {
                            year: "numeric",
                            month: "2-digit",
                            day: "2-digit",
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit"
                          })}
                        </td>
                          <td className="px-3 py-4 text-sm text-gray-900 sm:px-6">
                            <div className="max-w-[250px]">
                              <div className="font-medium truncate" title={formatCustomerName(order.customerSnapshot)}>
                                {formatCustomerName(order.customerSnapshot)}
                              </div>
                              {order.customerSnapshot?.phone && (
                                <div className="mt-1 text-xs text-gray-500">
                                  {formatPhone(order.customerSnapshot.phone)}
                                </div>
                              )}
                            </div>
                        </td>
                          <td className="px-3 py-4 text-sm text-gray-900 sm:px-6">
                          {new Intl.NumberFormat("ru-RU", {
                            style: "currency",
                            currency: "RUB",
                          }).format(order.totalAmount || 0)}
                        </td>
                          <td className="px-3 py-4 sm:px-6 whitespace-nowrap">
                            <span className={`px-2 py-1 text-xs rounded-full font-medium ${
                              order.paymentStatus?.toLowerCase() === "paid" 
                                ? "bg-green-100 text-green-800" 
                                : order.paymentStatus?.toLowerCase() === "refunded"
                                ? "bg-yellow-100 text-yellow-800"
                                : "bg-red-100 text-red-800"
                            }`}>
                              {formatPaymentStatus(order.paymentStatus)}
                            </span>
                          </td>
                          <td className="px-3 py-4 sm:px-6 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="text-xs sm:text-sm text-gray-700 min-w-[100px] font-medium">
                              {formatOrderStatus(order.orderStatus)}
                            </span>
                          <select
                            value={(() => {
                              let status = order.orderStatus;
                              // Если статус - это объект, извлекаем значение
                              if (status && typeof status === 'object') {
                                status = status.orderStatus || status.status;
                              }
                              return status ? String(status).toLowerCase().trim() : "created";
                            })()}
                            onChange={(e) => updateOrderStatus(order.id, e.target.value)}
                              className="text-xs sm:text-sm px-2 py-1 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#6F2A2B] w-full sm:w-auto"
                          >
                            <option value="created">Создан</option>
                            <option value="processing">В обработке</option>
                            <option value="shipped">Отправлен</option>
                            <option value="delivered">Доставлен</option>
                            <option value="cancelled">Отменен</option>
                          </select>
                          </div>
                        </td>
                          <td className="px-3 py-4 text-sm sm:px-6 whitespace-nowrap">
                          <button
                            onClick={() => handleOrderClick(order)}
                              className="text-[#6F2A2B] hover:text-[#5a2223] p-1"
                              title="Просмотр"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              </div>
            </div>

            {/* Мобильные/планшетные карточки */}
            <div className="space-y-4 lg:hidden">
              {orders.length === 0 ? (
                <div className="p-6 text-center text-gray-500 bg-white rounded-lg shadow">
                  Нет заказов
                </div>
              ) : (
                displayedOrders.map((order) => (
                  <div key={order.id} className="p-4 space-y-3 bg-white rounded-lg shadow">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">Заказ #{order.id}</h3>
                        <p className="mt-1 text-sm text-gray-500">
                          {new Date(order.createdAt).toLocaleString("ru-RU", {
                            year: "numeric",
                            month: "2-digit",
                            day: "2-digit",
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit"
                          })}
                        </p>
                      </div>
                      <button
                        onClick={() => handleOrderClick(order)}
                        className="text-[#6F2A2B] hover:text-[#5a2223] p-1"
                        title="Просмотр"
                      >
                        <Eye className="w-5 h-5" />
                      </button>
                    </div>
                    
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Клиент:</span>
                        <div className="text-right">
                          <div className="text-sm font-medium text-gray-900">
                            {formatCustomerName(order.customerSnapshot)}
                          </div>
                          {order.customerSnapshot?.phone && (
                            <div className="mt-1 text-xs text-gray-500">
                              {formatPhone(order.customerSnapshot.phone)}
                            </div>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Сумма:</span>
                        <span className="text-sm font-medium text-gray-900">
                          {new Intl.NumberFormat("ru-RU", {
                            style: "currency",
                            currency: "RUB",
                          }).format(order.totalAmount || 0)}
                        </span>
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Статус оплаты:</span>
                        <span className={`px-2 py-1 text-xs rounded-full font-medium ${
                          order.paymentStatus?.toLowerCase() === "paid" 
                            ? "bg-green-100 text-green-800" 
                            : order.paymentStatus?.toLowerCase() === "refunded"
                            ? "bg-yellow-100 text-yellow-800"
                            : "bg-red-100 text-red-800"
                        }`}>
                          {formatPaymentStatus(order.paymentStatus)}
                        </span>
                      </div>
                      
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-gray-600">Статус заказа:</span>
                          <span className="text-sm font-medium text-gray-900">
                            {formatOrderStatus(order.orderStatus)}
                          </span>
                        </div>
                        <select
                          value={(() => {
                            let status = order.orderStatus;
                            if (status && typeof status === 'object') {
                              status = status.orderStatus || status.status;
                            }
                            return status ? String(status).toLowerCase().trim() : "created";
                          })()}
                          onChange={(e) => updateOrderStatus(order.id, e.target.value)}
                          className="w-full text-sm px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#6F2A2B]"
                        >
                          <option value="created">Создан</option>
                          <option value="processing">В обработке</option>
                          <option value="shipped">Отправлен</option>
                          <option value="delivered">Доставлен</option>
                          <option value="cancelled">Отменен</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Пагинация */}
            {filteredOrders.length > pageSize && (
              <div className="flex items-center justify-between px-4 py-3 mt-6 bg-white border-t border-gray-200 sm:px-6">
                <div className="flex justify-between flex-1 sm:hidden">
                  <Button
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    variant="outline"
                    size="sm"
                    className="px-3"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Назад
                  </Button>
                  <div className="text-sm text-gray-700">
                    Страница {currentPage} из {totalPages}
                  </div>
                  <Button
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                    variant="outline"
                    size="sm"
                    className="px-3"
                  >
                    Вперед
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
                <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm text-gray-700">
                      Показано <span className="font-medium">{startIndex + 1}</span> - <span className="font-medium">{Math.min(endIndex, filteredOrders.length)}</span> из <span className="font-medium">{filteredOrders.length}</span> заказов
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                      disabled={currentPage === 1}
                      variant="outline"
                      size="sm"
                    >
                      <ChevronLeft className="w-4 h-4 mr-1" />
                      Предыдущая
                    </Button>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        let pageNum;
                        if (totalPages <= 5) {
                          pageNum = i + 1;
                        } else if (currentPage <= 3) {
                          pageNum = i + 1;
                        } else if (currentPage >= totalPages - 2) {
                          pageNum = totalPages - 4 + i;
                        } else {
                          pageNum = currentPage - 2 + i;
                        }
                        return (
                          <Button
                            key={pageNum}
                            onClick={() => setCurrentPage(pageNum)}
                            variant={currentPage === pageNum ? "default" : "outline"}
                            size="sm"
                            className={currentPage === pageNum ? "bg-[#6F2A2B] text-white hover:bg-[#5a2223]" : ""}
                          >
                            {pageNum}
                          </Button>
                        );
                      })}
                    </div>
                    <Button
                      onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                      disabled={currentPage === totalPages}
                      variant="outline"
                      size="sm"
                    >
                      Следующая
                      <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                  </div>
                </div>
              </div>
            )}
            
            <ToastMotion show={toast.show} type={toast.type}>
              {toast.message}
            </ToastMotion>
          </div>
        </main>
      </div>
      
      {selectedOrder && (
        <OrderModal
          order={orderDetails || selectedOrder}
          loading={loadingDetails}
          onClose={() => {
            setSelectedOrder(null);
            setOrderDetails(null);
          }}
          onUpdateStatus={updateOrderStatus}
          onConfirmPayment={confirmPayment}
          onOrderUpdate={async () => {
            if (selectedOrder) {
              // Перезагружаем детали заказа
              await loadOrderDetails(selectedOrder.id);
              // Перезагружаем список заказов для обновления суммы
              if (showUnpaidOnly) {
                await loadUnpaidOrders();
              } else {
                await loadOrders();
              }
              // Обновляем selectedOrder с новыми данными
              const adminToken = getAdminToken();
              try {
                const res = await fetch(`/api/admin/payments/${selectedOrder.id}/details`, {
                  headers: { Authorization: `Bearer ${adminToken}` },
                });
                if (res.ok) {
                  const updatedOrder = await res.json();
                  setSelectedOrder(updatedOrder);
                  setOrderDetails(updatedOrder);
                }
              } catch (e) {
                safeError("Error refreshing order:", e);
              }
            }
          }}
        />
      )}
    </div>
  );
}

function OrderModal({ order, loading, onClose, onUpdateStatus, onConfirmPayment, onOrderUpdate }) {
  const [editingPrices, setEditingPrices] = useState(false);
  const [orderItems, setOrderItems] = useState([]);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "success", show: false });

  useEffect(() => {
    // Инициализируем товары заказа
    if (order?.items || order?.orderItems) {
      const items = (order.items || order.orderItems || []).map(item => {
        // Определяем цену за единицу
        // Если есть price - это цена за единицу
        // Если есть totalPrice - это итоговая сумма, нужно разделить на quantity
        let pricePerUnit = 0;
        if (item.price) {
          pricePerUnit = item.price;
        } else if (item.totalPrice && item.quantity) {
          pricePerUnit = item.totalPrice / item.quantity;
        }
        
        return {
          id: item.id,
          productVariantId: item.productVariantId || item.productVariant?.id || item.productId,
          quantity: item.quantity || 0,
          price: pricePerUnit,
          productName: item.productName || item.product?.name || "-",
        };
      });
      setOrderItems(items);
    }
  }, [order]);

  const showToast = (message, type = "success") => {
    setToast({ message, type, show: true });
    setTimeout(() => setToast({ message: "", type: "success", show: false }), 3000);
  };

  const handlePriceChange = (itemId, newPrice) => {
    setOrderItems(items =>
      items.map(item =>
        item.id === itemId
          ? { ...item, price: parseFloat(newPrice) || 0 }
          : item
      )
    );
  };

  const handleSavePrices = async () => {
    try {
      setSaving(true);
      const adminToken = getAdminToken();

      // Вычисляем новую общую сумму
      const newTotalAmount = orderItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

      // Формируем запрос согласно API
      const requestBody = {
        orderStatus: order.orderStatus || "created",
        totalAmount: newTotalAmount,
        paymentStatus: order.paymentStatus || "unpaid",
        shippingAddress: order.shippingAddress || {},
        billingAddress: order.billingAddress || {},
        customerNotes: order.customerNotes || "",
        orderItems: orderItems.map(item => ({
          id: item.id,
          productVariantId: item.productVariantId,
          quantity: item.quantity,
          price: item.price,
        })),
        customerSnapshot: order.customerSnapshot || {},
        paymentMethod: order.paymentMethod || "",
      };

      const res = await fetch(`/api/orders/${order.id}/changedetails`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(requestBody),
      });

      if (res.ok) {
        setEditingPrices(false);
        showToast("Стоимость товаров успешно обновлена");
        // Обновляем заказ и список заказов
        if (onOrderUpdate) {
          await onOrderUpdate();
        }
      } else {
        const errorMessage = await handleApiError(res, "обновление", "стоимость товаров");
        showToast(errorMessage, "error");
      }
    } catch (e) {
      safeError("Error saving order prices:", e);
      const errorMessage = await handleApiError(e, "обновление", "стоимость товаров");
      showToast(errorMessage, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = () => {
    // Восстанавливаем исходные значения
    if (order?.items || order?.orderItems) {
      const items = (order.items || order.orderItems || []).map(item => ({
        id: item.id,
        productVariantId: item.productVariantId || item.productVariant?.id || item.productId,
        quantity: item.quantity || 0,
        price: item.price || item.totalPrice || 0,
        productName: item.productName || item.product?.name || "-",
      }));
      setOrderItems(items);
    }
    setEditingPrices(false);
  };
  // Форматирование статуса заказа
  const formatOrderStatus = (status) => {
    if (!status) return "-";
    
    // Убираем кавычки, если они есть
    let cleanStatus = String(status).trim();
    if (cleanStatus.startsWith('"') && cleanStatus.endsWith('"')) {
      cleanStatus = cleanStatus.slice(1, -1);
    }
    if (cleanStatus.startsWith("'") && cleanStatus.endsWith("'")) {
      cleanStatus = cleanStatus.slice(1, -1);
    }
    
    const normalizedStatus = cleanStatus.toLowerCase().trim();
    const statusMap = {
      created: "Создан",
      processing: "В обработке",
      shipped: "Отправлен",
      delivered: "Доставлен",
      cancelled: "Отменен",
    };
    
    const translated = statusMap[normalizedStatus];
    if (!translated) {
      safeWarn("[OrderModal] Unknown order status:", status, "normalized:", normalizedStatus);
      return cleanStatus || "-"; // Возвращаем очищенный статус или "-", если не найден перевод
    }
    
    return translated;
  };

  // Форматирование статуса оплаты
  const formatPaymentStatus = (status) => {
    if (!status) return "-";
    
    // Убираем кавычки, если они есть
    let cleanStatus = String(status).trim();
    if (cleanStatus.startsWith('"') && cleanStatus.endsWith('"')) {
      cleanStatus = cleanStatus.slice(1, -1);
    }
    if (cleanStatus.startsWith("'") && cleanStatus.endsWith("'")) {
      cleanStatus = cleanStatus.slice(1, -1);
    }
    
    const normalizedStatus = cleanStatus.toLowerCase().trim();
    const statusMap = {
      paid: "Оплачен",
      refunded: "Возвращен",
      unpaid: "Не оплачен",
    };
    
    const translated = statusMap[normalizedStatus];
    return translated || cleanStatus || "-";
  };

  return (
    <div 
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-2 bg-black bg-opacity-50 sm:p-4"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[95vh] sm:max-h-[90vh] overflow-y-auto m-2 sm:m-4"
      >
        <div className="p-3 sm:p-4 md:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">Заказ #{order?.id || "-"}</h2>
            <button
              onClick={onClose}
              className="text-2xl leading-none text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#6F2A2B]"></div>
            </div>
          ) : (
          <div className="space-y-6">
            {/* Общая информация */}
            <div className="border-b border-[#E8E8E8] pb-4">
              <h3 className="text-base sm:text-lg font-semibold text-[#1E1E1E] mb-3">Общая информация</h3>
              <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 sm:gap-4">
                <div>
                  <span className="text-[#6F6F6F]">Статус заказа:</span>
                  <span className="ml-2 font-medium text-[#1E1E1E]">
                    {formatOrderStatus(order.orderStatus)}
                  </span>
                </div>
                <div>
                  <span className="text-[#6F6F6F]">Статус оплаты:</span>
                  <span className="ml-2 font-medium text-[#1E1E1E]">
                    {formatPaymentStatus(order.paymentStatus)}
                  </span>
                </div>
                <div>
                  <span className="text-[#6F6F6F]">Метод оплаты:</span>
                  <span className="ml-2 font-medium text-[#1E1E1E]">
                    {order.paymentMethod || "-"}
                  </span>
                </div>
                <div>
                  <span className="text-[#6F6F6F]">Способ доставки:</span>
                  <span className="ml-2 font-medium text-[#1E1E1E]">
                    {order.deliveryMethod || "-"}
                  </span>
                </div>
                <div>
                  <span className="text-[#6F6F6F]">Дата создания:</span>
                  <span className="ml-2 font-medium text-[#1E1E1E]">
                    {order.createdAt ? new Date(order.createdAt).toLocaleString("ru-RU", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit"
                    }) : "-"}
                  </span>
                </div>
                <div>
                  <span className="text-[#6F6F6F]">Сумма заказа:</span>
                  <span className="ml-2 font-medium text-[#1E1E1E]">
                    {order.totalAmount ? `${order.totalAmount.toLocaleString("ru-RU")} ₽` : "-"}
                  </span>
                </div>
              </div>
            </div>

            {/* Информация о клиенте */}
            {order.customerSnapshot && Object.keys(order.customerSnapshot).length > 0 && (
              <div className="border-b border-[#E8E8E8] pb-4">
                <h3 className="text-base sm:text-lg font-semibold text-[#1E1E1E] mb-3">Информация о клиенте</h3>
                <div className="text-sm text-[#1E1E1E] space-y-1">
                  {order.customerSnapshot.last_name && (
                    <div><strong>Фамилия:</strong> {order.customerSnapshot.last_name}</div>
                  )}
                  {order.customerSnapshot.first_name && (
                    <div><strong>Имя:</strong> {order.customerSnapshot.first_name}</div>
                  )}
                  {order.customerSnapshot.middle_name && (
                    <div><strong>Отчество:</strong> {order.customerSnapshot.middle_name}</div>
                  )}
                  {order.customerSnapshot.email && (
                    <div><strong>Email:</strong> {order.customerSnapshot.email}</div>
                  )}
                  {order.customerSnapshot.phone && (
                    <div><strong>Телефон:</strong> {formatPhone(order.customerSnapshot.phone)}</div>
                  )}
                </div>
              </div>
            )}

            {/* Товары в заказе */}
            {(order.items || order.orderItems || orderItems.length > 0) && (
              <div className="border-b border-[#E8E8E8] pb-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-base sm:text-lg font-semibold text-[#1E1E1E]">Товары</h3>
                  {!editingPrices ? (
                    <Button
                      onClick={() => setEditingPrices(true)}
                      variant="outline"
                      size="sm"
                      className="text-[#6F2A2B] border-[#6F2A2B] hover:bg-[#6F2A2B] hover:text-white"
                    >
                      <Edit2 className="w-4 h-4 mr-1" />
                      Редактировать цены
                    </Button>
                  ) : (
                    <div className="flex gap-2">
                      <Button
                        onClick={handleSavePrices}
                        disabled={saving}
                        size="sm"
                        className="text-white bg-green-600 hover:bg-green-700"
                      >
                        <Save className="w-4 h-4 mr-1" />
                        {saving ? "Сохранение..." : "Сохранить"}
                      </Button>
                      <Button
                        onClick={handleCancelEdit}
                        disabled={saving}
                        variant="outline"
                        size="sm"
                      >
                        <X className="w-4 h-4 mr-1" />
                        Отмена
                      </Button>
                    </div>
                  )}
                </div>
                <div className="space-y-3">
                  {orderItems.map((item) => {
                    const originalItem = (order.items || order.orderItems || []).find(i => i.id === item.id);
                    return (
                      <div key={item.id} className="flex items-start justify-between p-3 rounded-lg bg-gray-50">
                        <div className="flex-1">
                          <div className="font-medium text-[#1E1E1E]">{item.productName || "-"}</div>
                          <div className="text-sm text-[#6F6F6F] mt-1">
                            Количество: {item.quantity || 0}
                          </div>
                          {originalItem?.sku && (
                            <div className="text-sm text-[#6F6F6F] mt-1">
                              Артикул: {originalItem.sku}
                            </div>
                          )}
                          {originalItem?.weight && (
                            <div className="text-sm text-[#6F6F6F] mt-1">
                              Вес: {formatWeight(originalItem.weight)}
                            </div>
                          )}
                          {item.productVariantId && (
                            <div className="text-sm text-[#6F6F6F] mt-1">
                              ID варианта: {item.productVariantId}
                            </div>
                          )}
                        </div>
                        <div className="ml-4 text-right">
                          {editingPrices ? (
                            <div className="space-y-2">
                              <div>
                                <label className="block mb-1 text-xs text-gray-600">Цена за единицу:</label>
                                <Input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={item.price || 0}
                                  onChange={(e) => handlePriceChange(item.id, e.target.value)}
                                  className="w-24 text-sm"
                                />
                              </div>
                              <div className="text-sm font-medium text-[#1E1E1E]">
                                Итого: {(item.price * item.quantity).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽
                              </div>
                            </div>
                          ) : (
                            <div className="font-medium text-[#1E1E1E]">
                              {item.price ? `${(item.price * item.quantity).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽` : "-"}
                              {item.quantity > 1 && (
                                <div className="mt-1 text-xs text-gray-500">
                                  {item.price.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽ × {item.quantity}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {editingPrices && (
                    <div className="p-3 mt-4 border border-blue-200 rounded bg-blue-50">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-blue-900">Новая общая сумма:</span>
                        <span className="text-lg font-bold text-blue-900">
                          {orderItems.reduce((sum, item) => sum + (item.price * item.quantity), 0).toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽
                        </span>
                      </div>
                      {order.totalAmount && (
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-xs text-blue-700">Текущая сумма:</span>
                          <span className="text-xs text-blue-700">
                            {order.totalAmount.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Адрес доставки */}
            {order.shippingAddress && Object.keys(order.shippingAddress).length > 0 && (
              <div className="border-b border-[#E8E8E8] pb-4">
                <h3 className="text-base sm:text-lg font-semibold text-[#1E1E1E] mb-3">Адрес доставки</h3>
                <div className="text-sm text-[#1E1E1E] space-y-1">
                  {order.shippingAddress.name && (
                    <div><strong>Получатель:</strong> {order.shippingAddress.name}</div>
                  )}
                  {order.shippingAddress.phone && (
                    <div><strong>Телефон:</strong> {order.shippingAddress.phone}</div>
                  )}
                  {order.shippingAddress.street && (
                    <div><strong>Адрес:</strong> {order.shippingAddress.street}</div>
                  )}
                </div>
              </div>
            )}

            {/* Примечания клиента */}
            {order.customerNotes && (
              <div className="border-b border-[#E8E8E8] pb-4">
                <h3 className="text-base sm:text-lg font-semibold text-[#1E1E1E] mb-3">Примечания клиента</h3>
                <div className="text-sm text-[#1E1E1E] whitespace-pre-wrap">
                  {order.customerNotes}
                </div>
              </div>
            )}

            {/* Управление заказом */}
            <div>
              <h3 className="text-lg font-semibold text-[#1E1E1E] mb-3">Управление заказом</h3>
              <div className="space-y-3">
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Изменить статус заказа:
                  </label>
                  <select
                    value={order.orderStatus?.toLowerCase() || "created"}
                    onChange={(e) => onUpdateStatus(order.id, e.target.value)}
                    className="w-full sm:w-auto px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#6F2A2B] text-sm"
                  >
                    <option value="created">Создан</option>
                    <option value="processing">В обработке</option>
                    <option value="shipped">Отправлен</option>
                    <option value="delivered">Доставлен</option>
                    <option value="cancelled">Отменен</option>
                  </select>
                </div>
                
                {/* Кнопка подтверждения оплаты */}
                {order.paymentStatus?.toLowerCase() !== "paid" && (
                  <div>
                    <Button
                      onClick={() => {
                        const paymentMethod = order.paymentMethod || "наличными";
                        const amount = order.totalAmount || 0;
                        onConfirmPayment(order.id, amount, paymentMethod);
                      }}
                      className="text-white bg-green-600 hover:bg-green-700"
                    >
                      Подтвердить оплату
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
          )}
        </div>
        <ToastMotion show={toast.show} type={toast.type}>
          {toast.message}
        </ToastMotion>
      </div>
    </div>
  );
}

