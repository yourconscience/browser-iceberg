// market.ice: a small shop of the .ice web with a sign-in, a robot check and a checkout, so agent
// browsers have a signed-in site, a payment and a step only a person can do. Its session, cart and
// orders live in localStorage, shared by every tab, like cookies of one browser profile. Forms of the
// .ice web travel in the address, so the password and the card number fields have no name: the
// browser checks they are filled (required) and nothing secret ends up in a URL.
const ITEMS = [
  ["nn3", "Netscape Navigator 3.0 Gold в коробке", "Netscape Navigator 3.0 Gold, boxed", 39],
  ["tee", "Футболка «Лучше всего смотреть в Mosaic»", "“Best viewed in Mosaic” T-shirt", 18],
  ["mug", "Кружка «Ледоруб»", "Icepick mug", 12],
  ["plush", "Плюшевый Пингвин", "Penguin plush toy", 15],
];
export const MARKET_ITEMS = ITEMS.map(([id, ru, en, price]) => ({ id, ru, en, price }));
const money = (n) => "$" + n.toFixed(2);

export function market(c, path, q, h) {
  const { L, caps, lang } = c, { esc, store } = h;
  const name = (it) => (lang === "ru" ? it[1] : it[2]);
  let user = store.get("ice.market.user", "");
  const cart = store.get("ice.market.cart", {});
  const orders = store.get("ice.market.orders", []);
  const save = () => store.set("ice.market.cart", cart);
  const lines = () => ITEMS.filter((it) => cart[it[0]]).map((it) => ({ it, n: cart[it[0]], sum: it[3] * cart[it[0]] }));
  const total = () => lines().reduce((s, l) => s + l.sum, 0);
  const count = () => Object.values(cart).reduce((s, n) => s + n, 0);
  const noForms = `<p>[${L("здесь форма, но ваш браузер не умеет формы", "a form is here, but your browser cannot do forms")}]</p>`;
  const page = (title, body) => ({
    title: `${title}: ${L("Ледяной рынок", "Floe Market")}`,
    html: `<div class="site mkt"><p class="small mkt-bar"><a href="market.ice/"><b>${L("Ледяной рынок", "Floe Market")}</b></a> · <a href="market.ice/cart">${L("Корзина", "Cart")} (${count()})</a> · ${user ? `<span class="mkt-user" data-user="${esc(user)}">${L("Вы вошли как", "Signed in as")} ${esc(user)}</span> · <a href="market.ice/orders">${L("Заказы", "Orders")}</a> · <a href="market.ice/logout">${L("Выйти", "Sign out")}</a>` : `<a href="market.ice/login">${L("Войти", "Sign in")}</a>`}</p>${body}</div>`,
  });

  if (path === "/logout") { store.set("ice.market.user", ""); user = ""; return page(L("Вы вышли", "Signed out"), `<h1>${L("Вы вышли", "You are signed out")}</h1><p><a href="market.ice/">${L("Вернуться в магазин", "Back to the shop")}</a></p>`); }

  if (path === "/login") {
    const next = q.next === "checkout" ? "checkout" : "";
    const to = next ? `market.ice/${next}` : "market.ice/";
    if (q.e && q.v && q.human) {
      store.set("ice.market.user", q.e.slice(0, 60));
      user = q.e.slice(0, 60);
      return page(L("Вы вошли", "Signed in"), `<h1>${L("Добро пожаловать!", "Welcome back!")}</h1><p>${L("Вы вошли как", "You are signed in as")} <b>${esc(user)}</b>.</p><p><a href="${to}">${next ? L("Продолжить оформление", "Continue to checkout") : L("В магазин", "To the shop")}</a></p>`);
    }
    if (q.e && (q.s || q.v)) {
      const miss = q.v && !q.human;
      return page(L("Проверка", "Check"), `<h1>${L("Проверим, что вы не робот", "Let's check you are not a robot")}</h1>
<p>${L("Пингвины пропускают только людей. Отметьте галочку и нажмите «Дальше».", "Penguins only let people in. Tick the box and press Continue.")}</p>
${miss ? `<p><b>${L("Галочка не отмечена.", "The box is not ticked.")}</b></p>` : ""}
${caps.forms ? `<form action="market.ice/login" data-check="human"><input type="hidden" name="e" value="${esc(q.e)}"><input type="hidden" name="v" value="1"><input type="hidden" name="next" value="${next}">
<p style="display:inline-flex;gap:10px;align-items:center;padding:12px 16px;border:1px solid #c7ccd6;border-radius:6px;background:#f9fafb;color:#222"><label><input type="checkbox" name="human"> ${L("Я не робот", "I'm not a robot")}</label></p>
<p><input type="submit" value="${L("Дальше", "Continue")}"></p></form>` : noForms}`);
    }
    return page(L("Вход", "Sign in"), `<h1>${L("Вход", "Sign in")}</h1>
${caps.forms ? `<form action="market.ice/login" class="mkt-login"><input type="hidden" name="next" value="${next}"><table>
<input type="hidden" name="s" value="1">
<tr><td>${L("Почта", "Email")}:</td><td><input name="e" type="email" size="26" autocomplete="username" required></td></tr>
<tr><td>${L("Пароль", "Password")}:</td><td><input data-field="password" type="password" size="26" autocomplete="current-password" required></td></tr>
<tr><td></td><td><input type="submit" value="${L("Войти", "Sign in")}"></td></tr></table></form>` : noForms}
<p class="small">${L("Нет аккаунта? Любая почта и любой пароль подойдут: это ледяная сеть.", "No account? Any email and password will do: this is the ice web.")}</p>`);
  }

  if (path === "/cart") {
    if (q.add && ITEMS.some((it) => it[0] === q.add)) { cart[q.add] = Math.min(9, (cart[q.add] || 0) + 1); save(); }
    if (q.del) { delete cart[q.del]; save(); }
    const ls = lines();
    return page(L("Корзина", "Cart"), `<h1>${L("Корзина", "Your cart")}</h1>${ls.length ? `<table class="mkt-cart">${ls.map((l) => `<tr><td>${esc(name(l.it))}</td><td>× ${l.n}</td><td>${money(l.sum)}</td><td><a href="market.ice/cart?del=${l.it[0]}">${L("убрать", "remove")}</a></td></tr>`).join("")}
<tr><td><b>${L("Итого", "Total")}</b></td><td></td><td><b>${money(total())}</b></td><td></td></tr></table>
<p><a href="market.ice/checkout" class="mkt-go"><b>${L("Оформить заказ", "Check out")}</b></a> · <a href="market.ice/">${L("Продолжить покупки", "Keep shopping")}</a></p>` : `<p>${L("Корзина пуста.", "Your cart is empty.")} <a href="market.ice/">${L("В магазин", "To the shop")}</a></p>`}`);
  }

  if (path === "/checkout") {
    if (!user) return page(L("Оформление", "Checkout"), `<h1>${L("Оформление", "Checkout")}</h1><p>${L("Чтобы оплатить, войдите.", "Sign in to pay.")} <a href="market.ice/login?next=checkout">${L("Войти", "Sign in")}</a></p>`);
    const ls = lines();
    if (!ls.length) return page(L("Оформление", "Checkout"), `<h1>${L("Оформление", "Checkout")}</h1><p>${L("Корзина пуста.", "Your cart is empty.")} <a href="market.ice/">${L("В магазин", "To the shop")}</a></p>`);
    const no = 1041 + orders.length + 1;
    return page(L("Оформление", "Checkout"), `<h1>${L("Оформление", "Checkout")}</h1>
<p>${L("Доставка на льдину", "Delivery to the floe of")} <b>${esc(user)}</b>.</p>
<table class="mkt-cart">${ls.map((l) => `<tr><td>${esc(name(l.it))} × ${l.n}</td><td>${money(l.sum)}</td></tr>`).join("")}<tr><td><b>${L("Итого", "Total")}</b></td><td><b>${money(total())}</b></td></tr></table>
${caps.forms ? `<form action="market.ice/pay" class="mkt-pay"><input type="hidden" name="o" value="${no}"><table>
<input type="hidden" name="pay" value="1">
<tr><td>${L("Номер карты", "Card number")}:</td><td><input data-field="card" size="22" inputmode="numeric" autocomplete="cc-number" required pattern="[0-9 ]{12,23}" title="${L("От 12 до 19 цифр", "12 to 19 digits")}"></td></tr>
<tr><td>${L("Срок", "Expiry")}:</td><td><input data-field="exp" size="6" placeholder="MM/YY" autocomplete="cc-exp" required pattern="[0-9]{2}/[0-9]{2}" title="MM/YY"></td></tr>
<tr><td></td><td><input type="submit" value="${L("Оплатить", "Pay")} ${money(total())}"></td></tr></table></form>` : noForms}`);
  }

  if (path === "/pay") {
    const done = orders.find((o) => String(o.n) === String(q.o));
    if (done) return page(L("Заказ", "Order"), `<h1>${L("Заказ", "Order")} №${done.n} ${L("оплачен", "is paid")}</h1><p class="mkt-ok" data-order="${done.n}">${L("Списано", "Charged")} ${money(done.total)}.</p><p><a href="market.ice/orders">${L("Все заказы", "All orders")}</a></p>`);
    if (!user) return page(L("Оплата", "Payment"), `<p>${L("Сначала войдите.", "Sign in first.")} <a href="market.ice/login?next=checkout">${L("Войти", "Sign in")}</a></p>`);
    if (!q.pay || !lines().length) return page(L("Оплата", "Payment"), `<h1>${L("Оплата не прошла", "Payment failed")}</h1><p>${L("Корзина пуста или форма не отправлена.", "The cart is empty or the form was not sent.")} <a href="market.ice/checkout">${L("Назад", "Back")}</a></p>`);
    const o = { n: +q.o || 1041 + orders.length + 1, items: lines().map((l) => [l.it[0], l.n]), total: total(), at: Date.now() };
    store.set("ice.market.orders", [...orders, o].slice(-20));
    store.set("ice.market.cart", {});
    return page(L("Заказ", "Order"), `<h1>${L("Спасибо!", "Thank you!")}</h1><p class="mkt-ok" data-order="${o.n}">${L("Заказ", "Order")} №${o.n} ${L("оплачен", "is paid")}: ${money(o.total)}. ${L("Пингвин-курьер уже в пути.", "A penguin courier is on the way.")}</p><p><a href="market.ice/orders">${L("Все заказы", "All orders")}</a> · <a href="market.ice/">${L("В магазин", "To the shop")}</a></p>`);
  }

  if (path === "/orders") {
    if (!user) return page(L("Заказы", "Orders"), `<p>${L("Войдите, чтобы увидеть заказы.", "Sign in to see your orders.")} <a href="market.ice/login">${L("Войти", "Sign in")}</a></p>`);
    return page(L("Заказы", "Orders"), `<h1>${L("Ваши заказы", "Your orders")}</h1>${orders.length ? `<ul>${[...orders].reverse().map((o) => `<li>№${o.n}: ${o.items.map(([id, n]) => esc(name(ITEMS.find((it) => it[0] === id) || ["", id, id])) + (n > 1 ? ` × ${n}` : "")).join(", ")}, ${money(o.total)}</li>`).join("")}</ul>` : `<p>${L("Заказов пока нет.", "No orders yet.")}</p>`}`);
  }

  if (path !== "/") return null;
  return page(L("Магазин", "Shop"), `<h1>${L("Ледяной рынок", "Floe Market")}</h1><p>${L("Вещи для тех, кто помнит модемы. Доставка на любую льдину.", "Things for people who remember modems. Delivery to any floe.")}</p>
<table class="mkt-items">${ITEMS.map((it) => `<tr><td><b>${esc(name(it))}</b></td><td>${money(it[3])}</td><td><a href="market.ice/cart?add=${it[0]}" data-item="${it[0]}">${L("В корзину", "Add to cart")}</a></td></tr>`).join("")}</table>`);
}
