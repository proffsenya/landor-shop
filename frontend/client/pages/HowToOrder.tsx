"use client";

import React from 'react';
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BreadcrumbNav from "@/components/BreadcrumbNav";
import { PageFade } from "@/utils/PageAnimations";
import Link from "next/link";

export default function HowToOrder() {
  return (
    <div className="flex flex-col min-h-screen bg-white">
      <Header />
      <PageFade>
      <div className="container flex-grow px-4 py-8 mx-auto">
        <BreadcrumbNav items={[
          { label: "Главная", to: "/" },
          { label: "Как сделать заказ" }
        ]} />
        <div className="p-6 bg-white border border-gray-200 rounded-lg">
          <PageFade>
          <h2 className=" text-[#6F2A2B] text-2xl sm:text-[28px] lg:text-3xl leading-none mb-6 sm:mb-7 lg:mb-15">Как сделать заказ</h2>
          </PageFade>
          <PageFade>
          <section className="mb-10">
            <h3 className="mb-2 text-xl font-semibold ">Выбор товара</h3>
            <ul className="pl-6 text-gray-700 list-decimal">
              <li>
                <strong>Перейдите на страницу каталога.</strong><br />
                В каталоге вам будет представлен список товаров и фильтров.
              </li>
              <li>
                <strong>Используйте фильтры для выбора товара.</strong><br />
                В левой части страницы вы найдете фильтры, такие как "Категория", "Цена", "Бренд" и другие. Вы можете использовать их, чтобы сузить поиск и найти подходящий товар.<br />
                Например, если вы ищете "сухой корм" для собак, выберите категорию "Сухие корма" в фильтре "По категории" и установите желаемый диапазон цен.
              </li>
              <li>
                <strong>Просмотрите список товаров.</strong><br />
                После применения фильтров на странице появится список товаров, соответствующих вашим запросам. Ознакомьтесь с ними, кликнув на товар для получения подробной информации (фото, описание, цена, состав и т.д.).
              </li>
            </ul>
          </section>
          </PageFade>
          <PageFade>
          <section className="mb-6">
            <ul className="pl-6 text-gray-700 list-decimal">
              <li>
                <strong>Выберите товар.</strong><br />
                После того как вы нашли нужный товар, нажмите на кнопку "Добавить в корзину" под картинкой товара. Это добавит товар в вашу корзину.
              </li>
              <li>
                <strong>Проверьте корзину.</strong><br />
                В правом верхнем углу страницы будет отображаться значок корзины с количеством добавленных товаров. Нажмите на значок, чтобы открыть корзину и проверить все выбранные товары.<br />
                Если вы хотите что-то изменить (например, количество товара или удалить товар из корзины), вы можете сделать это здесь.
              </li>
            </ul>
          </section>
          </PageFade>
          <PageFade>
          <section className="mb-6">
            <ul className="pl-6 text-gray-700 list-decimal">
              <li>
                <strong>Перейдите в корзину.</strong><br />
                Когда вы убедились, что в корзине все товары в нужном количестве, нажмите на кнопку "Оформить заказ". Вы будете перенаправлены на страницу оформления заказа.
              </li>
              <li>
                <strong>Заполнение контактных данных.</strong><br />
                На странице оформления заказа вам нужно будет ввести свои контактные данные. Укажите:
                <ul className="pl-6 list-disc">
                  <li>ФИО — для идентификации заказчика.</li>
                  <li>Телефон — для связи с вами в случае возникновения вопросов по заказу.</li>
                  <li>Адрес доставки — укажите точный адрес для доставки товара (улица, дом, квартира, почтовый индекс).</li>
                </ul>
              </li>
              <li>
                <strong>Выбор способа доставки.</strong><br />
                Выберите один из доступных способов доставки:
                <ul className="pl-6 list-disc">
                  <li>Доставка курьером — выберите, если хотите, чтобы товар доставил курьер на указанный Вами адрес.</li>
                  <li>Доставка транспортной компанией.</li>
                </ul>
              </li>
              <li>
                <strong>Выбор способа оплаты.</strong><br />
                Доступны следующие способы оплаты:
                <ul className="pl-6 list-disc">
                  <li><strong>Наличными курьеру (скидка 3%)</strong> — если вы хотите оплатить заказ при получении (только для Москвы и Московской области).</li>
                  <li><strong>QR-код через СБП</strong> — для оплаты через систему быстрых платежей (СБП).</li>
                  <li><strong>Оплата по реквизитам</strong> — если вы хотите оплатить через банковский перевод, выберите этот метод.</li>
                </ul>
              </li>
            </ul>
          </section>
          </PageFade>
          <PageFade>
          <section className="mb-6">
            <ul className="pl-6 text-gray-700 list-decimal">
              <li>
                <strong>Проверьте введенные данные.</strong><br />
                Перед тем как окончательно оформить заказ, вам нужно будет еще раз проверить все введенные данные:
                <ul className="pl-6 list-disc">
                  <li>Контактные данные.</li>
                  <li>Адрес доставки.</li>
                  <li>Способ доставки.</li>
                  <li>Способ оплаты.</li>
                  <li>Список товаров в корзине.</li>
                </ul>
              </li>
              <li>
                <strong>Оформите заказ.</strong><br />
                Когда все данные будут проверены, нажмите кнопку "Оформить заказ". Это будет означать, что ваш заказ подтвержден.<br />
                После оформления заказа на указанный вами телефон поступим звонок с дополнительным подтверждением и согласованием вашего заказа.
              </li>
            </ul>
          </section>
          </PageFade>
          <PageFade>
          <section className="mb-6">
            <ul className="pl-6 text-gray-700 list-decimal">
              <li>
                <strong>Ожидание доставки.</strong><br />
                После того как заказ оформлен, с вами свяжется оператор для уточнения времени доставки.<br />
                Курьер свяжется с вами за 20-30 минут до прибытия, чтобы подтвердить точное время.
              </li>
              <li>
                <strong>Оплата при получении.</strong><br />
                Если вы выбрали <strong>оплату наличными при получении</strong>, то курьер примет оплату в момент доставки.<br />
                Для остальных способов оплаты вам будет предложен <strong>QR-код для оплаты через СБП</strong> или <strong>реквизиты для банковского перевода</strong>.
              </li>
            </ul>
          </section>
          </PageFade>
          <PageFade>
          <section className="mb-6">
            <ul className="pl-6 text-gray-700 list-decimal">
              <p>
                Для более подробной информации по оплате и доставке перейдите в соответствующий раздел
                <Link href= "/deliverypayment" className="font-semibold text-blue-500"> "Доставка и оплата"</Link>
              </p>
            </ul>
          </section>
          </PageFade>
        </div>
      </div>
      </PageFade>
      <Footer />
    </div>
  );
}
