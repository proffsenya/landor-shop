"use client";

import { apiJson, ApiError, jsonResponse } from "@/api/http";
import type { CartDto, CreateOrderDto, OrderDto } from "@/api/contracts";
import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BreadcrumbNav from "@/components/BreadcrumbNav";
import { Trash2 } from "lucide-react";
import Link from "next/link";
import { PageFade, ListMotion, ToastMotion } from "@/utils/PageAnimations";
import { motion, AnimatePresence } from "framer-motion";
import { AuthToast } from "@/components/AuthToast";
import { getAuthToken } from "@/utils/auth";
import { formatName, formatPhone } from "@/utils/formatting";
import { validateReceiver, validatePhone, validateAddress } from "@/utils/validation";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { handleApiError } from "@/utils/errorMessages";
import { safeError, safeWarn } from "@/utils/logger";

// Алиас для совместимости
const formatReceiver = formatName;
const STORAGE_CART = (authToken) => `cart:variants:${authToken || "guest"}`;

async function safeText(res) {
  try { return await res.text(); } catch { return ""; }
}

const loadSet = (key) => {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
};
const saveSet = (key, set) => {
  try {
    sessionStorage.setItem(key, JSON.stringify(Array.from(set)));
  } catch {}
};


// ---- утилиты отображения ----
const fmtMoney = (n) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    minimumFractionDigits: 0,
  }).format(n);

const pluralGoods = (n) =>
  n === 1 ? "товар" : n > 1 && n < 5 ? "товара" : "товаров";

// Приводим ответ бэкенда к виду, понятному UI
const mapCartResponse = (data: CartDto) => {
  const items = Array.isArray(data?.cartItems) ? data.cartItems : [];
  return items.map((row) => ({
    id: String(row?.id), // стабильный ключ строки = cartItem.id
    cartItemId: Number(row?.id ?? 0),
    productId: Number(row?.productId ?? 0),
    variantId: Number(row?.variantId ?? NaN), // variantId обязателен, не используем productId как fallback
    name: row?.displayName || row?.productName || "Товар",
    price: Number(row?.currentPrice ?? row?.priceAtAdded ?? row?.price ?? 0),
    quantity: Math.max(1, Number(row?.quantity ?? 1)),
    image: row?.imageUrl || "/korm1.svg",
    weight: row?.weightLabel || "",
    stock: Number(row?.stock ?? row?.availableStock ?? row?.quantityInStock ?? 0), // Количество в наличии
  }));
};

type CartOperation = "quantity" | "remove" | "checkout";

export default function Cart() {
  const authToken = getAuthToken();
  const cartKey = STORAGE_CART(authToken);

  const [items, setItems] = useState<ReturnType<typeof mapCartResponse>>([]);
  const activeOperation = useRef<CartOperation | null>(null);
  const [operation, setOperation] = useState<CartOperation | null>(null);

  function beginOperation(next: CartOperation) {
    if (activeOperation.current) return false;
    activeOperation.current = next;
    setOperation(next);
    return true;
  }

  function finishOperation() {
    activeOperation.current = null;
    setOperation(null);
  }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selected, setSelected] = useState(new Set());
  const [payMethod, setPayMethod] = useState("cash");
  const [deliveryMethod, setDeliveryMethod] = useState("courier");
  const [receiver, setReceiver] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [consent, setConsent] = useState(false);
  const [toast, setToast] = useState("");
  const [toastType, setToastType] = useState("success"); // "success" или "error"
  const [showAuthToast, setShowAuthToast] = useState(false);
  const [authToastMessage, setAuthToastMessage] = useState("");
  const [errors, setErrors] = useState({
    receiver: "",
    phone: "",
    address: "",
    consent: "",
  });

  const allSelected = selected.size === items.length && items.length > 0;
  const isEmpty = !loading && items.length === 0;

  const showToast = (msg, duration = 3000, type = "success") => {
    setToast(msg);
    setToastType(type);
    setTimeout(() => {
      setToast("");
      setToastType("success");
    }, duration);
  };

  // ---- загрузка корзины с бэкенда ----
  const fetchCart = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/cart", {
        method: "GET",
        headers: {
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
      });
      
      // Обработка 401 - показываем пустую корзину и уведомление
      if (res.status === 401) {
        setItems([]);
        setSelected(new Set());
        setError(""); // Не показываем техническую ошибку
        setAuthToastMessage("Для просмотра корзины необходимо авторизоваться");
        setShowAuthToast(true);
        setLoading(false);
        return;
      }
      
      if (!res.ok) {
        let body = "";
        try {
          body = await res.text();
        } catch {}
        throw new Error(`HTTP ${res.status}${body ? ` · ${body}` : ""}`);
      }
      const data = await res.json();
      const mapped = mapCartResponse(data);
      setItems(mapped);
      setSelected(new Set(mapped.map((i) => i.id))); // выбрать всё по умолчанию

      // синхронизируем локальный набор вариантов «в корзине», чтобы кнопки на карточках были актуальны
      const setCart = new Set(
        mapped
          .map((i) => i.variantId)
          .filter((v) => v !== null && v !== undefined)
          .map(String)
      );
      saveSet(cartKey, setCart);
    } catch (e) {
      // Проверяем, не 401 ли это (может быть в сообщении об ошибке)
      if (e?.message && (e.message.includes("401") || e.message.includes("Unauthorized"))) {
        setItems([]);
        setSelected(new Set());
        setError(""); // Не показываем техническую ошибку
        setAuthToastMessage("Для просмотра корзины необходимо авторизоваться");
        setShowAuthToast(true);
      } else {
        setItems([]);
        setSelected(new Set());
        setError(e?.message || "Не удалось загрузить корзину");
      }
    } finally {
      setLoading(false);
    }
  }, [authToken, cartKey]);

  // Вызываем fetchCart при монтировании
  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  // Слушаем события обновления корзины - делаем легкий fetch только при изменениях
  useEffect(() => {
    const handleCartUpdate = () => {
      // Проверяем, изменился ли список в sessionStorage
      const storedIds = (() => {
        try {
          const raw = sessionStorage.getItem(cartKey);
          if (!raw) return [];
          return JSON.parse(raw);
        } catch {
          return [];
        }
      })();
      
      // Сравниваем текущий список с хранимым
      const currentVariantIds = items
        .map((item) => item.variantId)
        .filter((id) => id !== null && id !== undefined)
        .map(String)
        .sort();
      const storedVariantIds = storedIds.sort();
      
      const idsChanged = 
        currentVariantIds.length !== storedVariantIds.length ||
        currentVariantIds.some((id, idx) => id !== storedVariantIds[idx]);
      
      if (idsChanged) {
        // Только если список действительно изменился, делаем легкий fetch
        fetchCart();
      } else {
      }
    };

    window.addEventListener("cart:update", handleCartUpdate);
    window.addEventListener("cart:changed", handleCartUpdate);

    return () => {
      window.removeEventListener("cart:update", handleCartUpdate);
      window.removeEventListener("cart:changed", handleCartUpdate);
    };
  }, [cartKey, items, fetchCart]);

  // ---- API: удаление позиции из корзины ----
  async function apiRemoveCartItem(item) {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    };
    const vId = Number(item.variantId);

    if (!Number.isFinite(vId)) {
      safeWarn("[cart] variantId отсутствует у позиции, удалить нельзя:", item);
      return false;
    }

    try {
      const r = await fetch(`/api/cart/${encodeURIComponent(vId)}`, {
        method: "DELETE",
        headers,
        body: JSON.stringify({
          variantId: vId,
          quantity: 1,
        }),
      });

      if (r.ok) return true;
      safeWarn(
        "DELETE /api/cart/:variantId ->",
        r.status,
        await safeText(r)
      );
      return false;
    } catch (e) {
      safeWarn("delete error", e);
      return false;
    }
  }

  async function changeQuantity(id: string, direction: "inc" | "dec") {
    const item = items.find((row) => row.id === id);
    if (!item || !Number.isSafeInteger(item.variantId) || (direction === "dec" && item.quantity <= 1)) return;
    if (direction === "inc" && item.stock > 0 && item.quantity >= item.stock) {
      showToast(`В наличии только ${item.stock} шт.`);
      return;
    }
    if (!beginOperation("quantity")) return;
    try {
      const data = await apiJson<CartDto>(`/api/cart/${item.variantId}/${direction}`, {
        method: "POST", headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!Array.isArray(data?.cartItems)) throw new Error("Не удалось получить количество из корзины.");
      const updated = mapCartResponse(data);
      const liveIds = new Set(updated.map((row) => row.id));
      setItems((previous) => updated.map((row) => {
        const old = previous.find((entry) => entry.id === row.id);
        return { ...row, stock: row.stock || old?.stock || 0 };
      }));
      setSelected((previous) => new Set([...previous].filter((id) => liveIds.has(String(id)))));
      saveSet(cartKey, new Set(updated.map((row) => String(row.variantId))));
      window.dispatchEvent(new Event("cart:update"));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setAuthToastMessage("Для изменения корзины необходимо авторизоваться");
        setShowAuthToast(true);
      } else if (error instanceof ApiError && [400, 422].includes(error.status)) {
        showToast(error.message || "Товара недостаточно в наличии", 3000, "error");
      } else {
        showToast("Не удалось изменить количество. Повторите попытку.", 3000, "error");
      }
    } finally {
      finishOperation();
    }
  }

  // ---- локальные действия (оптимистично) ----
  const toggleAll = () => {
    setSelected((prev) =>
      prev.size === items.length ? new Set() : new Set(items.map((i) => i.id))
    );
  };
  const toggleOne = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };
  const removeItem = async (id) => {
    const item = items.find((x) => x.id === id);
    if (!item || !beginOperation("remove")) return;
    const wasSelected = selected.has(id);
    try {

      // оптимистично скрываем конкретную строку
      setItems((prev) => prev.filter((i) => i.id !== id));
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });

      const ok = await apiRemoveCartItem(item);

      if (ok) {
        showToast("Товар удалён из корзины");

        // обновляем локальный список variantId в корзине (для кнопок «В корзину»)
        if (Number.isFinite(item.variantId)) {
          const setCart = loadSet(cartKey);
          setCart.delete(String(item.variantId));
          saveSet(cartKey, setCart);
        }

        // сообщим хедеру, чтобы обновил бейдж
        window.dispatchEvent(new Event("cart:update"));
      } else {
        // откат
        setItems((prev) => [item, ...prev]);
        if (wasSelected) setSelected((prev) => new Set([...prev, id]));
        showToast("Не получилось удалить. Повторите позже");
      }
    } finally {
      finishOperation();
    }
  };

  // ---- вычисления ----
  const { totalCount, totalPrice } = useMemo(() => {
    // Считаем только выбранные товары
    const selectedItems = items.filter((i) => selected.has(i.id));
    const count = selectedItems.reduce((sum, i) => sum + i.quantity, 0);
    const price = selectedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
    return { totalCount: count, totalPrice: price };
  }, [items, selected]);

  // Форматирование ФИО: первая буква каждого слова заглавная
  // Функции форматирования и валидации импортированы из утилит
  const formatReceiver = formatName; // formatReceiver это то же самое что formatName

  // Валидация всех полей
  const validateForm = () => {
    const newErrors = {
      receiver: validateReceiver(receiver),
      phone: validatePhone(phone),
      address: validateAddress(address),
      consent: consent ? "" : "Необходимо согласие",
    };
    setErrors(newErrors);
    return !newErrors.receiver && !newErrors.phone && !newErrors.address && !newErrors.consent;
  };

  const onPay = async () => {
    // Проверка авторизации
    if (!authToken || authToken === "guest") {
      showToast("Для оформления заказа необходимо авторизоваться", 3000);
      return;
    }

    // Проверяем, есть ли выбранные товары
    if (selected.size === 0) {
      showToast("Выберите товары для оформления заказа");
      return;
    }

    // Валидируем форму
    if (!validateForm()) {
      showToast("Пожалуйста, исправьте ошибки в форме");
      return;
    }

    if (!beginOperation("checkout")) return;
    try {
      // Получаем cartItemIds выбранных товаров
      const selectedItems = items.filter((i) => selected.has(i.id));
      const cartItemIds = selectedItems.map((i) => i.cartItemId).filter((id) => id > 0);

      if (cartItemIds.length === 0) {
        showToast("Не удалось определить товары для заказа");
        return;
      }

      // Нормализуем номер телефона для отправки в API (убираем форматирование, оставляем только цифры)
      // Гарантируем, что номер начинается с 7
      let normalizedPhone = phone.replace(/[\s\-()\+]/g, "");
      if (normalizedPhone.startsWith("8")) {
        normalizedPhone = "7" + normalizedPhone.slice(1);
      }
      if (!normalizedPhone.startsWith("7") && normalizedPhone.length === 10) {
        normalizedPhone = "7" + normalizedPhone;
      }
      
      // Формируем адреса (используем один адрес для обоих)
      // По структуре из API: { name, phone, street }
      const shippingAddress = {
        name: receiver.trim(),
        phone: normalizedPhone,
        street: address.trim(),
      };

      const billingAddress = { ...shippingAddress };

      // Парсим ФИО на отдельные части
      // Порядок: Фамилия Имя Отчество (как в России)
      const fullNameParts = receiver.trim().split(/\s+/).filter(Boolean);
      const lastName = fullNameParts[0] || "";      // Фамилия (первое слово)
      const firstName = fullNameParts[1] || "";     // Имя (второе слово)
      const middleName = fullNameParts.length >= 3 ? fullNameParts[2] : ""; // Отчество (третье слово, если есть)

      // Формируем customerSnapshot по структуре из API
      const customerSnapshot = {
        phone: normalizedPhone,
        last_name: lastName,
        middle_name: middleName,
        first_name: firstName,
        email: "", // Email можно получить из профиля, если нужно
      };

      // Маппинг способа оплаты для API (передаем строковые значения как отображаются пользователю)
      const paymentMethodMap = {
        cash: "Наличными",
        sbp: "СБП",
        requisites: "По реквизитам"
      };
      
      const apiPaymentMethod = paymentMethodMap[payMethod] || "Наличными";

      // Маппинг способа доставки для API
      const deliveryMethodMap = {
        courier: "Доставка курьером для Москвы и МО",
        transport: "Доставка транспортной компанией"
      };
      
      const apiDeliveryMethod = deliveryMethodMap[deliveryMethod] || "Доставка курьером для Москвы и МО";

      const requestBody: CreateOrderDto = {
        cartItemIds: cartItemIds,
        billingAddress: billingAddress,
        shippingAddress: shippingAddress,
        customerSnapshot: customerSnapshot,
        customerNotes: customerNotes.trim() || "",
        paymentMethod: apiPaymentMethod,
        deliveryMethod: apiDeliveryMethod,
      };

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (authToken && authToken !== "guest") {
        headers.Authorization = `Bearer ${authToken}`;
      }

      const response = await fetch("/api/orders", {
        method: "POST",
        headers,
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        if (response.status === 401) {
          setAuthToastMessage("Для оформления заказа необходимо авторизоваться");
          setShowAuthToast(true);
          return;
        }
        // Используем утилиту для преобразования ошибки в понятное сообщение
        const errorMessage = await handleApiError(response, "оформление заказа", "заказ");
        throw new Error(errorMessage);
      }

      const order = await jsonResponse<OrderDto>(response);
      await fetchCart();
      window.dispatchEvent(new Event("cart:update"));
      showToast(order?.id ? `Заказ №${order.id} оформлен` : "Заказ успешно оформлен!", 5000);
    } catch (error) {
      safeError("Error creating order:", error);
      showToast(error.message || "Не удалось оформить заказ. Попробуйте позже.", 5000, "error");
    } finally {
      finishOperation();
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-white">
      <Header />
      <PageFade className="flex flex-col flex-grow">
        <div className="flex-grow container mx-auto px-4 sm:px-6 lg:px-[80px] py-8 lg:py-10">
          <BreadcrumbNav items={[
            { label: "Главная", to: "/" },
            { label: "Корзина" }
          ]} />
          <h1 className="text-[#6F2A2B] text-2xl sm:text-3xl mb-8 lg:mb-20">
            Ваша корзина
          </h1>

          {/* Состояния загрузки/ошибки */}
          {loading && (
            <div className="py-12 text-center text-gray-500">Загрузка…</div>
          )}
          {!loading && error && (
            <div className="py-12 text-center text-red-600">{error}</div>
          )}

          {/* Пустая корзина */}
          {!loading && !error && isEmpty && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col items-center justify-center py-12 sm:py-16"
            >
              <img
                src="/empty.svg"
                alt="Корзина пуста"
                className="h-auto mb-4 w-60 sm:w-72 sm:mb-6"
              />
              <p className=" text-[16px] sm:text-[18px] mb-3 sm:mb-4">
                Корзина ждёт товаров
              </p>
              <Link
                href="/catalog"
                className="bg-[#6F2A2B] text-white px-5 py-2.5 rounded-full hover:bg-[#5a2223] transition-colors text-sm sm:text-base"
              >
                За покупками
              </Link>
            </motion.div>
          )}

          {/* Корзина с товарами */}
          {!loading && !error && !isEmpty && (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-6 lg:gap-8">
              {/* Левая часть */}
              <div>
                {/* Шапка таблицы — desktop */}
                <div className="hidden lg:grid grid-cols-[150px_200px_1fr_200px_150px_60px] items-center border-b border-[#E2E2E2] pb-2 text-[#1E1E1E] text-[15px]">
                  <div className="flex items-center gap-2 pl-1">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      className="w-4 h-4 accent-[#6F2A2B]"
                    />
                    <span>Выбрать всё</span>
                  </div>
                  <div>Товар</div>
                  <div />
                  <div className="text-center">Количество</div>
                  <div className="text-center">Стоимость</div>
                  <div className="text-center">Удалить</div>
                </div>

                {/* «Выбрать всё» — mobile */}
                <div className="mb-3 lg:hidden">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      className="w-4 h-4 accent-[#6F2A2B]"
                    />
                    <span className="text-sm text-[#1E1E1E]">Выбрать всё</span>
                  </label>
                </div>

                {/* Desktop строки */}
                <div className="hidden lg:block">
                  <motion.div initial={false}>
                    <AnimatePresence mode="sync">
                      {items.map((i) => (
                        <motion.div
                          key={i.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.25, ease: "easeOut" }}
                          style={{ position: "relative", translateX: 0 }}
                          transformTemplate={({ y, scale, rotate }) =>
                            `translateY(${y || 0}) ${scale ? `scale(${scale})` : ""} ${rotate ? `rotate(${rotate})` : ""}`
                          }
                          className="border-b border-[#E2E2E2] py-4 lg:py-6"
                        >
                          <div className="grid grid-cols-[50px_110px_1fr_200px_150px_60px] items-center">
                            <div className="pl-1">
                              <input
                                type="checkbox"
                                checked={selected.has(i.id)}
                                onChange={() => toggleOne(i.id)}
                                className="w-4 h-4 accent-[#6F2A2B]"
                              />
                            </div>

                            <div className="pl-4">
                              <img
                                src={i.image || "/korm1.svg"}
                                alt={i.name}
                                className="w-[80px] h-[110px] object-contain"
                                onError={(e) => {
                                  e.currentTarget.src = "/korm1.svg";
                                }}
                              />
                            </div>

                            <div className="pl-2">
                              <p className="text-[15px] text-[#1E1E1E] leading-tight">
                                {i.name}
                              </p>
                              {i.weight ? (
                                <p className="text-sm text-[#7A7A7A] mt-2">
                                  Вес: {i.weight}
                                </p>
                              ) : null}
                            </div>

                            <div className="flex justify-center">
                              <div className="flex items-center justify-between w-[120px] h-[38px] border border-[#1E1E1E] rounded-full text-[16px]">
                                <button
                                  aria-label="Увеличить количество"
                                  onClick={() => changeQuantity(i.id, "inc")}
                                  disabled={operation !== null || (i.stock > 0 && i.quantity >= i.stock)}
                                  className={`w-10 text-lg leading-none ${
                                    i.stock > 0 && i.quantity >= i.stock
                                      ? "opacity-50 cursor-not-allowed"
                                      : "hover:opacity-70"
                                  }`}
                                >
                                  +
                                </button>
                                <span>{i.quantity}</span>
                                <button
                                  aria-label="Уменьшить количество"
                                  disabled={operation !== null || i.quantity <= 1}
                                  onClick={() => changeQuantity(i.id, "dec")}
                                  className="w-10 text-lg leading-none hover:opacity-70"
                                >
                                  –
                                </button>
                              </div>
                            </div>

                            <div className="text-center text-[#6F2A2B] text-[16px]">
                              {fmtMoney(i.price * i.quantity)}
                            </div>

                            <div className="flex justify-center">
                              <button
                                disabled={operation !== null}
                                onClick={() => removeItem(i.id)}
                                className="hover:opacity-70"
                                aria-label="Удалить"
                              >
                                <Trash2 className="w-5 h-5 text-[#1E1E1E]" />
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </motion.div>
                </div>

                {/* Mobile/Tablet карточки */}
                <div className="lg:hidden">
                  <ListMotion
                    items={items}
                    renderItem={(i) => (
                      <div className="border-b border-[#E2E2E2] py-4">
                        <div className="grid grid-cols-[36px_auto] gap-3">
                          <div className="pt-1">
                            <input
                              type="checkbox"
                              checked={selected.has(i.id)}
                              onChange={() => toggleOne(i.id)}
                              className="w-4 h-4 accent-[#6F2A2B]"
                            />
                          </div>

                          <div>
                            <div className="flex gap-3">
                              <div className="flex-shrink-0 w-16 h-24">
                                <img
                                  src={i.image || "/korm1.svg"}
                                  alt={i.name}
                                  className="object-contain w-full h-full"
                                  onError={(e) => {
                                    e.currentTarget.src = "/korm1.svg";
                                  }}
                                />
                              </div>
                              <div className="flex-1">
                                <p className="text-[15px] text-[#1E1E1E] leading-tight">
                                  {i.name}
                                </p>
                                {i.weight ? (
                                  <p className="text-sm text-[#7A7A7A] mt-1">
                                    Вес: {i.weight}
                                  </p>
                                ) : null}
                              </div>
                            </div>

                            <div className="flex items-center justify-between mt-3">
                              <div className="flex items-center">
                                <div className="flex items-center justify-between w-[110px] h-[36px] border border-[#1E1E1E] rounded-full text-[16px]">
                                  <button
                                    aria-label="Увеличить количество"
                                    onClick={() => changeQuantity(i.id, "inc")}
                                    disabled={operation !== null || (i.stock > 0 && i.quantity >= i.stock)}
                                    className={`w-10 text-lg leading-none ${
                                      i.stock > 0 && i.quantity >= i.stock
                                        ? "opacity-50 cursor-not-allowed"
                                        : "hover:opacity-70"
                                    }`}
                                  >
                                    +
                                  </button>
                                  <span>{i.quantity}</span>
                                  <button
                                    aria-label="Уменьшить количество"
                                  disabled={operation !== null || i.quantity <= 1}
                                  onClick={() => changeQuantity(i.id, "dec")}
                                    className="w-10 text-lg leading-none"
                                  >
                                    –
                                  </button>
                                </div>
                              </div>

                              <div className="flex items-center gap-3">
                                <div className="text-[#6F2A2B] text-[16px]">
                                  {fmtMoney(i.price * i.quantity)}
                                </div>
                                <button
                                  disabled={operation !== null}
                                onClick={() => removeItem(i.id)}
                                  className="p-2 rounded hover:bg-gray-100"
                                  aria-label="Удалить"
                                >
                                  <Trash2 className="w-5 h-5 text-[#1E1E1E]" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  />
                </div>

                <div className="mt-6">
                  <Link
                    href="/catalog"
                    className="text-[#1E1E1E] text-[15px] hover:text-[#6F2A2B]"
                  >
                    ← В каталог
                  </Link>
                </div>
              </div>

              {/* Правая часть (сайдбар) */}
              <motion.div
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3 }}
                className="lg:border-l lg:border-[#E2E2E2] lg:pl-8"
              >
                <div className="border border-[#E2E2E2] rounded-[12px] p-5 sm:p-6 shadow-sm lg:sticky lg:top-4">
                  <h2 className="text-center text-[#1E1E1E] text-[18px] sm:text-[20px]">
                    Информация по заказу
                  </h2>

                  <div className="mt-4 sm:mt-5">
                    <div className="text-[#6F2A2B] text-[15px] sm:text-[16px] mb-2">
                      Итоговая стоимость
                    </div>
                    <div className="flex items-baseline justify-between">
                      <div className="text-[15px] sm:text-[16px]">
                        {totalCount} {pluralGoods(totalCount)}
                      </div>
                      <div className="text-[16px] font-medium text-[#1E1E1E]">
                        {fmtMoney(totalPrice)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 sm:mt-6">
                    <p className="text-[#6F2A2B] mb-3">Способ оплаты</p>
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 text-[15px] cursor-pointer hover:opacity-80">
                        <input
                          type="radio"
                          name="pay"
                          value="cash"
                          checked={payMethod === "cash"}
                          onChange={() => setPayMethod("cash")}
                          className="accent-[#6F2A2B]"
                        />
                        Наличными
                      </label>
                      <label className="flex items-center gap-2 text-[15px] cursor-pointer hover:opacity-80">
                        <input
                          type="radio"
                          name="pay"
                          value="sbp"
                          checked={payMethod === "sbp"}
                          onChange={() => setPayMethod("sbp")}
                          className="accent-[#6F2A2B]"
                        />
                        СБП
                      </label>
                      <label className="flex items-center gap-2 text-[15px] cursor-pointer hover:opacity-80">
                        <input
                          type="radio"
                          name="pay"
                          value="requisites"
                          checked={payMethod === "requisites"}
                          onChange={() => setPayMethod("requisites")}
                          className="accent-[#6F2A2B]"
                        />
                        По реквизитам
                      </label>
                    </div>
                  </div>

                  <div className="mt-5 sm:mt-6">
                    <p className="text-[#6F2A2B] mb-3">Способ доставки</p>
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 text-[15px] cursor-pointer hover:opacity-80">
                        <input
                          type="radio"
                          name="delivery"
                          value="courier"
                          checked={deliveryMethod === "courier"}
                          onChange={() => setDeliveryMethod("courier")}
                          className="accent-[#6F2A2B]"
                        />
                        Доставка курьером для Москвы и МО
                      </label>
                      <label className="flex items-center gap-2 text-[15px] cursor-pointer hover:opacity-80">
                        <input
                          type="radio"
                          name="delivery"
                          value="transport"
                          checked={deliveryMethod === "transport"}
                          onChange={() => setDeliveryMethod("transport")}
                          className="accent-[#6F2A2B]"
                        />
                        Доставка транспортной компанией
                      </label>
                    </div>
                  </div>

                  <div className="mt-5 sm:mt-6">
                    <p className="text-[#6F2A2B] mb-3">Данные для доставки</p>
                    <div className="mb-3">
                      <input
                        value={receiver}
                        onChange={(e) => {
                          const formatted = formatReceiver(e.target.value);
                          setReceiver(formatted);
                          if (errors.receiver) {
                            setErrors((prev) => ({ ...prev, receiver: validateReceiver(formatted) }));
                          }
                        }}
                        onBlur={() => {
                          const formatted = formatReceiver(receiver);
                          setReceiver(formatted);
                          setErrors((prev) => ({ ...prev, receiver: validateReceiver(formatted) }));
                        }}
                        placeholder="Иванов Иван Иванович"
                        className={`w-full h-[40px] border rounded px-3 text-[14px] placeholder:text-[#B0B0B0] ${
                          errors.receiver ? "border-red-500" : "border-[#E2E2E2]"
                        }`}
                      />
                      {errors.receiver ? (
                        <p className="mt-1 text-xs text-red-500">{errors.receiver}</p>
                      ) : !receiver.trim() ? (
                        <p className="mt-1 text-xs text-gray-500">Пример: Иванов Иван Иванович</p>
                      ) : null}
                    </div>
                    <div className="mb-3">
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => {
                          const formatted = formatPhone(e.target.value);
                          setPhone(formatted);
                          if (errors.phone) {
                            setErrors((prev) => ({ ...prev, phone: validatePhone(formatted) }));
                          }
                        }}
                        onBlur={() => {
                          setErrors((prev) => ({ ...prev, phone: validatePhone(phone) }));
                        }}
                        placeholder="+7 (999) 123-45-67"
                        className={`w-full h-[40px] border rounded px-3 text-[14px] placeholder:text-[#B0B0B0] ${
                          errors.phone ? "border-red-500" : "border-[#E2E2E2]"
                        }`}
                      />
                      {errors.phone ? (
                        <p className="mt-1 text-xs text-red-500">{errors.phone}</p>
                      ) : !phone.trim() ? (
                        <p className="mt-1 text-xs text-gray-500">Пример: +7 (999) 123-45-67</p>
                      ) : null}
                    </div>
                    <div className="mb-4">
                      <input
                        value={address}
                        onChange={(e) => {
                          setAddress(e.target.value);
                          if (errors.address) {
                            setErrors((prev) => ({ ...prev, address: validateAddress(e.target.value) }));
                          }
                        }}
                        onBlur={() => {
                          setErrors((prev) => ({ ...prev, address: validateAddress(address) }));
                        }}
                        placeholder="г. Москва, ул. Ленина, д. 10, кв. 25"
                        className={`w-full h-[40px] border rounded px-3 text-[14px] placeholder:text-[#B0B0B0] ${
                          errors.address ? "border-red-500" : "border-[#E2E2E2]"
                        }`}
                      />
                      {errors.address ? (
                        <p className="mt-1 text-xs text-red-500">{errors.address}</p>
                      ) : !address.trim() ? (
                        <p className="mt-1 text-xs text-gray-500">Пример: г. Москва, ул. Ленина, д. 10, кв. 25</p>
                      ) : null}
                    </div>
                    
                    {/* Комментарий клиента */}
                    <div className="mb-4">
                      <Label htmlFor="customerNotes" className="text-[#6F2A2B] text-[15px] mb-2 block">
                        Комментарий к заказу
                      </Label>
                      <Textarea
                        id="customerNotes"
                        value={customerNotes}
                        onChange={(e) => setCustomerNotes(e.target.value)}
                        placeholder="Например: не звонить, оставить у двери, позвонить за час и т.д."
                        className="w-full min-h-[100px] border-[#E2E2E2] text-[14px] placeholder:text-[#B0B0B0] resize-y"
                        maxLength={500}
                      />
                      {customerNotes.length > 0 && (
                        <p className="mt-1 text-xs text-gray-500">
                          {customerNotes.length}/500 символов
                        </p>
                      )}
                    </div>

                    {/* Согласие на обработку персональных данных */}
                    <div className="mb-4">
                      <div className="flex items-start gap-3">
                        <Checkbox
                          id="consent"
                          checked={consent}
                          onCheckedChange={(checked) => {
                            setConsent(checked === true);
                            if (errors.consent) {
                              setErrors((prev) => ({ ...prev, consent: "" }));
                            }
                          }}
                          className="mt-1"
                        />
                        <Label htmlFor="consent" className="flex-1 text-sm text-gray-700 cursor-pointer">
                          Нажимая на кнопку, вы даете согласие на обработку персональных данных и соглашаетесь с{" "}
                          <Link href="/privacy-policy" className="text-[#6F2A2B] underline hover:text-[#5a2223]" target="_blank" rel="noopener noreferrer">
                            политикой конфиденциальности
                          </Link>
                          . <span className="text-red-500">*</span>
                        </Label>
                      </div>
                      {errors.consent && (
                        <p className="mt-1 text-xs text-red-500">{errors.consent}</p>
                      )}
                    </div>
                    
                    <button
                      onClick={onPay}
                      disabled={operation !== null}
                      aria-busy={operation === "checkout"}
                      className="w-full h-[48px] sm:h-[50px] rounded bg-[#6F2A2B] text-white text-[15px] sm:text-[16px] hover:bg-[#5a2223]"
                    >
                      {operation === "checkout" ? "Оформляем заказ…" : "Заказать"}
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </div>


        {/* Тосты */}
        <ToastMotion show={!!toast} type={toastType}>{toast}</ToastMotion>
        <AuthToast 
          show={showAuthToast} 
          onClose={() => setShowAuthToast(false)}
          message={authToastMessage}
        />
      </PageFade>
      <Footer />
    </div>
  );
}