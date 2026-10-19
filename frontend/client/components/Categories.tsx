import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { HoverLift, StaggerItem } from "../utils/CatalogAnimations";
import { getAdminToken } from "@/utils/adminAuth";
import { safeError, safeWarn } from "@/utils/logger";

// Маппинг slug'ов категорий на изображения и цвета
const categoryConfig = {
  cat: {
    image: "/categories/cat1.webp",
      bgColor: "#FFF4D8",
    },
  minicat: {
    image: "/categories/minicat.webp",
      bgColor: "#E7F4D8",
  },
  dog: {
    image: "/categories/dog1.webp",
      bgColor: "#FCE4FA",
    },
  minidog: {
    image: "/categories/minidog1.webp",
      bgColor: "#EFE2E0",
  },
  filler: {
    image: "/categories/napolnitel.webp",
    bgColor: "#E4EEF7",
  },
  accessories: {
    image: "/categories/acs.webp",
    bgColor: "#f5e3cdff",//f8d5abff
  },
};

// Значения по умолчанию для категорий без конфигурации
const defaultConfig = {
  image: "/categories/cat1.webp",
  bgColor: "#FFF4D8",
};

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadCategories = useCallback(async () => {
    try {
      setLoading(true);
      const token = getAdminToken();
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      
      const res = await fetch("/api/catalog/categories", { headers });
      
      if (res.ok) {
        const data = await res.json();
        
        // Определяем порядок категорий: cat, minicat, filler, accessories, dog, minidog
        const allowedSlugs = ["cat", "minicat", "filler", "accessories", "dog", "minidog"];
        
        // Маппинг названий категорий (на случай, если в API другие названия)
        const categoryNames = {
          cat: "Кошка",
          minicat: "Котенок",
          filler: "Наполнитель",
          accessories: "Аксессуары",
          dog: "Собака",
          minidog: "Щенок",
        };
        
        // Фильтруем только нужные категории в правильном порядке
        const processedCategories = allowedSlugs
          .map((slug) => {
            // Ищем категорию в данных из API
            const cat = Array.isArray(data)
              ? data.find((c) => c.slug === slug && (c.isActive === undefined || c.isActive !== false))
              : null;
            
            const config = categoryConfig[slug] || defaultConfig;
            
            // Если категория найдена в API, используем её данные
            if (cat) {
              return {
                id: cat.id,
                name: cat.name,
                slug: cat.slug,
                image: config.image,
                bgColor: config.bgColor,
              };
            }
            
            // Если категории нет в API, создаем дефолтную категорию
            // Это гарантирует, что все нужные категории будут отображены
            return {
              id: slug, // Используем slug как временный ID
              name: categoryNames[slug] || slug,
              slug: slug,
              image: config.image,
              bgColor: config.bgColor,
            };
          })
          .filter(Boolean); // Убираем null значения (на всякий случай)
        
        setCategories(processedCategories);
      } else {
        safeError("Failed to load categories:", res.status);
        setCategories([]);
      }
    } catch (e) {
      safeError("Error loading categories:", e);
      setCategories([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  // Слушаем события обновления категорий из админки
  useEffect(() => {
    const handleCategoriesUpdated = () => {
      loadCategories();
    };

    window.addEventListener("catalog:categories-updated", handleCategoriesUpdated);

    return () => {
      window.removeEventListener("catalog:categories-updated", handleCategoriesUpdated);
    };
  }, [loadCategories]);

  return (
    <section className="py-12 bg-white sm:py-14">
      <div className="container px-4 mx-auto">
        {/* Заголовок */}
        <div className="flex flex-col items-center justify-between gap-3 mb-8 text-center sm:flex-row sm:mb-12 sm:text-left">
          <h2 className="text-xl sm:text-2xl text-[#6F2A2B]">
            Популярные категории
          </h2>
          <a
            href="/catalog"
            className="text-sm sm:text-base text-[#6F2A2B] hover:opacity-70"
          >
            Все категории
          </a>
        </div>

        {/* Сетка */}
        

        
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#6F2A2B]"></div>
          </div>
        ) : categories.length === 0 ? (
          <div className="py-12 text-center text-gray-500">
            Нет категорий для отображения
          </div>
        ) : (
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-6 sm:gap-8 lg:gap-10 justify-items-center">
            {categories.map((category) => (
              <StaggerItem key={category.id}>
            <HoverLift>
            <Link
                    href={`/catalog?category=${category.slug}`}
              className="relative w-[140px] sm:w-[160px] lg:w-[180px] flex flex-col items-center cursor-pointer"
            >
              {/* Фото */}
              <div
                className="z-10 w-[80px] h-[80px] sm:w-[90px] sm:h-[90px] lg:w-[100px] lg:h-[100px] rounded-full flex items-center justify-center overflow-hidden"
                style={{ backgroundColor: category.bgColor }}
              >
                <img
                  src={category.image}
                  loading="lazy"
                  decoding="async"
                  width={167}
                  height={167}
                  alt={category.name}
                  className="object-cover w-full h-full rounded-full"
                />
              </div>

              {/* Нижний блок */}
              <div
                className="w-full sm:w-[160px] lg:w-[180px] h-[90px] sm:h-[100px] lg:h-[110px] rounded-[16px] -mt-[24px] flex flex-col items-center justify-center text-center"
                style={{ backgroundColor: category.bgColor }}
              >
                <h3 className="text-[13px] sm:text-[15px] lg:text-[16px] font-medium text-[#6F2A2B] leading-tight">
                  {category.name}
                </h3>
              </div>
            </Link>
            </HoverLift>
          </StaggerItem>
          ))}
        </div>
        )}
        
      </div>
    </section>
  );
}
