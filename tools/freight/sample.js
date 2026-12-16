// Only fictional records, kept in memory. No remote API, login or delivery.
const day = (n) => new Date(Date.now() + n * 86400000).toISOString();
const rows = [
  [
    "Нить Севера",
    "77",
    "Москва",
    "14.13",
    "Пошив одежды и интернет-магазин",
    "north",
  ],
  [
    "Липовый цвет",
    "16",
    "Казань",
    "20.42",
    "Производство натуральной косметики",
    "linden",
  ],
  [
    "Тихая полка",
    "78",
    "Санкт-Петербург",
    "47.91",
    "Интернет-магазин книг и декора",
    "shelf",
  ],
  [
    "Форма дерева",
    "66",
    "Екатеринбург",
    "31.09",
    "Мебель для офисов и кафе",
    "wood",
  ],
  [
    "Крой и цвет",
    "77",
    "Москва",
    "47.91",
    "Интернет-магазин детской одежды",
    "cut",
  ],
  [
    "Точка росы",
    "54",
    "Новосибирск",
    "20.42",
    "Производство уходовой косметики",
    "dew",
  ],
  [
    "Грань света",
    "78",
    "Санкт-Петербург",
    "27.40",
    "Светильники и комплектующие",
    "light",
  ],
  ["Берег керамики", "16", "Казань", "23.41", "Керамическая посуда", "coast"],
  [
    "Краски утра",
    "77",
    "Москва",
    "47.91",
    "Интернет-магазин товаров для творчества",
    "morning",
  ],
  [
    "Линия ткани",
    "66",
    "Екатеринбург",
    "14.19",
    "Одежда и домашний текстиль",
    "cloth",
  ],
  ["Маяк и море", "54", "Новосибирск", "47.91", "Спортивное снаряжение", "sea"],
  [
    "Чайный сад",
    "77",
    "Москва",
    "10.83",
    "Кофе и чай для ресторанов",
    "garden",
  ],
];
const companies = rows.map(
  ([name, region, address, okved, activity, slug], i) => {
    const id = String(i + 1),
      contacts = [
        {
          id,
          company_id: id,
          company_name: name,
          value: "info@" + slug + ".example",
          kind: "email",
          state: "verified",
          role: "Отдел заказов",
          source_url: "https://github.com/DrMogger/SearchForCDEK",
        },
      ];
    return {
      id,
      name,
      region,
      address,
      region_name: address,
      activity,
      okved,
      contacts,
      channels: contacts,
      signals: [],
      updated_at: day(-i),
      facts: { employees: 14 + i * 6 },
      source: i % 2 ? "web" : "checko",
      business_profile: {
        products: activity,
        shipments: [
          "Посылки по России",
          "Короба до 10 кг",
          "Доставка по городу",
        ][i % 3],
      },
      last_interaction:
        i % 2 ? null : { at: day(-i - 1), channel: i % 3 ? "call" : "email" },
    };
  },
);
const stages = [
  ["qualification", "Квалификация"],
  ["contact", "Контакт найден"],
  ["outreach", "Первое касание"],
  ["response", "Ответ"],
  ["meeting", "Встреча"],
  ["won", "Сделка"],
  ["lost", "Отказ"],
];
const owners = ["Анна", "Михаил"];
const tasks = companies
  .slice(0, 5)
  .map((c, i) => ({
    id: c.id,
    company_id: c.id,
    company_name: c.name,
    title: [
      "Обсудить тарифы",
      "Уточнить объём отправлений",
      "Согласовать маршрут",
      "Назначить встречу",
      "Подготовить расчёт",
    ][i],
    owner: owners[i % 2],
    due: day(i + 1),
    state: "open",
  }));
const deals = tasks.map((t, i) => ({
  ...t,
  title: companies[i].business_profile.shipments,
  next_action: t.title,
  stage: stages[i][0],
  amount: 15000 + i * 7500,
  activities: [],
  contacts: [],
  research_contacts: [],
}));
const lists = [
    {
      id: "shops",
      name: "Интернет-магазины",
      members: 4,
      ids: ["3", "5", "9", "11"],
      created_at: day(-3),
    },
  ],
  saved = [],
  history = [];
const without = (array, item) => {
  if (item) array.splice(array.indexOf(item), 1);
};
export async function api(url, method = "GET", body = {}) {
  const [p, search] = url.split("?"),
    f = Object.fromEntries(new URLSearchParams(search)),
    id = p.split("/").pop();
  if (p === "/overview")
    return { companies: companies.length, deals: deals.length, labels: {} };
  if (p === "/me") return { name: "Демо" };
  if (p === "/prospect-web" && method === "GET")
    return { items: history, monitors: [] };
  if (p === "/prospecting/interpret") {
    const q = body.query.toLowerCase(),
      filters = {};
    if (/москв/.test(q)) filters.region = "77";
    if (/одежд/.test(q)) filters.okved = "14";
    else if (/косметик/.test(q)) filters.okved = "20.42";
    else if (/склад/.test(q)) filters.source = "web";
    else if (/интернет/.test(q)) filters.okved = "47.91";
    else if (!filters.region) filters.q = body.query;
    if (/ещё не/.test(q)) filters.relationship = "untouched";
    history.unshift({
      id: day(0),
      created_at: day(0),
      query: body.query,
      state: "completed",
    });
    return { filters };
  }
  if (
    [
      "/prospecting",
      "/contact-search",
      "/companies",
      "/crm/companies",
    ].includes(p)
  ) {
    let items = companies.filter(
      (c) =>
        [c.name, c.activity, c.address, c.contacts[0].value]
          .join(" ")
          .toLowerCase()
          .includes((f.q || "").toLowerCase()) &&
        (!f.region ||
          c.region === f.region ||
          c.address.toLowerCase().includes(f.region.toLowerCase())) &&
        (!f.source || c.source === f.source) &&
        (!f.list_id ||
          lists.find((x) => x.id === f.list_id)?.ids.includes(c.id)) &&
        (!f.okved ||
          c.okved.startsWith(f.okved) ||
          c.activity.toLowerCase().includes(f.okved.toLowerCase())) &&
        (!f.relationship ||
          (f.relationship === "contacted") === !!c.last_interaction) &&
        (!f.contact || ["email", "verified"].includes(f.contact)) &&
        (!f.scope || f.scope === "prospects") &&
        (!f.delivery || f.delivery === "unknown") &&
        (!f.employees_min || c.facts.employees >= +f.employees_min) &&
        (!f.employees_max || c.facts.employees <= +f.employees_max),
    );
    if (p === "/contact-search") items = items.flatMap((c) => c.contacts);
    return {
      items,
      total: items.length,
      limit: 100,
      lists,
      saved,
      users: [],
      regions: companies,
      signal_types: [],
    };
  }
  if (p.startsWith("/companies/")) return companies.find((c) => c.id === id);
  if (p === "/lists") {
    const list = {
      ...body,
      id: day(0),
      ids: [],
      members: 0,
      created_at: day(0),
    };
    lists.push(list);
    return list;
  }
  if (p.startsWith("/lists/")) {
    const list = lists.find((x) => x.id === p.split("/")[2]);
    if (id === "members") {
      list.ids = [...new Set([...list.ids, ...body.company_ids])];
      list.members = list.ids.length;
    }
    if (method === "DELETE") without(lists, list);
    if (id === "export")
      return companies.filter((c) => list.ids.includes(c.id));
    return list;
  }
  if (p === "/saved-searches") return saved.push({ ...body, id: day(0) });
  if (p.startsWith("/saved-searches/"))
    return without(
      saved,
      saved.find((x) => x.id === id),
    );
  if (p === "/manager/tasks") return { items: tasks.slice() };
  if (p.startsWith("/manager/tasks/"))
    return Object.assign(
      tasks.find((x) => x.id === id),
      body,
    );
  if (p === "/crm") {
    const active = deals.filter((d) => !["won", "lost"].includes(d.stage));
    return {
      deals: deals.slice(),
      stages,
      owners,
      activity_kinds: [
        ["call", "Звонок"],
        ["email", "Письмо"],
        ["note", "Заметка"],
      ],
      summary: {
        open: active.length,
        overdue: active.filter((d) => Date.parse(d.due) < Date.now()).length,
        won: deals.filter((d) => d.stage === "won").length,
        amount: active.reduce((a, d) => a + Number(d.amount || 0), 0),
      },
    };
  }
  if (p === "/crm/deals") {
    const deal = {
      ...body,
      id: day(0),
      company_name: companies.find((c) => c.id === body.company_id)?.name,
      contacts: [],
      activities: [],
      research_contacts: [],
    };
    deals.push(deal);
    return deal;
  }
  if (p.startsWith("/crm/deals/")) {
    const deal = deals.find((d) => d.id === p.split("/")[3]);
    if (method === "DELETE") return without(deals, deal);
    if (id === "activities") deal.activities.push({ ...body, id: day(0) });
    else if (method === "PATCH") Object.assign(deal, body);
    return { ...deal };
  }
  if (method === "GET") return { items: [], monitors: [] };
  throw new Error("В демоверсии доступны только локальные данные.");
}
