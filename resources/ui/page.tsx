"use client";

import BynSymbol from "./byn-symbol";
import PublicHeader from "./public-header";
import SiteFooter from "./site-footer";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  Cake,
  CarFront,
  Check,
  Clapperboard,
  Copy,
  Dice5,
  Download,
  Gamepad2,
  Gift,
  Heart,
  Menu,
  LoaderCircle,
  Plus,
  Printer,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
  Utensils,
  X,
  WandSparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

function reachMetrikaGoal(goal: "sale" | "promocode") {
  try {
    const ym = (window as Window & { ym?: (counter: number, method: "reachGoal", target: string) => void }).ym;
    if (typeof ym === "function") ym(114113381, "reachGoal", goal);
  } catch {
    // Analytics must not interrupt checkout.
  }
}

type Art = "sparkles" | "gift" | "gamepad" | "burger" | "dice" | "heart" | "shopping" | "cake" | "movie" | "car" | "hotwheels";
const DEFAULT_ICON_LAYOUT = { x: 0, y: 0, size: 100 };
type IconLayout = typeof DEFAULT_ICON_LAYOUT;
type Wish = { text: string; palette: number; art: Art; image?: string; iconLayout?: IconLayout; imageBackground?: { enabled: boolean; color: string; opacity: number } };
type Template = "classic" | "frame" | "minimal" | "ticket" | "ribbon" | "newyear" | "birthday" | "magic" | "antique";
type Pattern = "confetti" | "dots" | "waves" | "plain" | "snowflakes" | "color-dots" | "stars" | "hearts";
const PRINT_FORMATS = {
  "9x13": { label: "9 × 13 см", width: 130, height: 90 },
  "10x15": { label: "10 × 15 см", width: 150, height: 100 },
  a6: { label: "A6 · 105 × 148 мм", width: 148, height: 105 },
  a5: { label: "A5 · 148 × 210 мм", width: 210, height: 148 },
} as const;
type PrintFormat = keyof typeof PRINT_FORMATS;

function getPrintFormat(format?: PrintFormat) {
  return PRINT_FORMATS[format ?? "10x15"] ?? PRINT_FORMATS["10x15"];
}

type PageAppearance = {
  backgroundImage?: string;
  backgroundOpacity?: number;
  backgroundColor?: string;
  accentColor?: string;
  textColor?: string;
};

type Book = PageAppearance & {
  pageAppearance?: Record<string, PageAppearance>;
  printFormat?: PrintFormat;
  template?: Template;
  pattern?: Pattern;
  patternDensity?: number;
  patternSeed?: number;
  backgroundImage?: string;
  backgroundColor?: string;
  accentColor?: string;
  textColor?: string;
  completed?: number[];
  title: string;
  count: number;
  coverTitle: string;
  recipient: string;
  issued: string;
  validFrom: string;
  validUntil: string;
  coverPalette: number;
  rules: string[];
  wishes: Wish[];
};

const PALETTES = [
  { name: "Небесный", bg: "#dff0ff", accent: "#cc483b", soft: "#fff1cc" },
  { name: "Лимонный", bg: "#fff2ba", accent: "#277a8a", soft: "#fff9df" },
  { name: "Мятный", bg: "#d9f4e7", accent: "#db5f42", soft: "#fff1d5" },
  { name: "Лавандовый", bg: "#e9e4fb", accent: "#7352a5", soft: "#fff1db" },
  { name: "Персиковый", bg: "#ffe3d5", accent: "#bd4b64", soft: "#fff5d4" },
  { name: "Солнечный", bg: "#ffe1a6", accent: "#b8443d", soft: "#fff5e0" },
];

const ART_OPTIONS: { key: Art; name: string; Icon: LucideIcon }[] = [
  { key: "sparkles", name: "Звёзды", Icon: Sparkles },
  { key: "gift", name: "Подарок", Icon: Gift },
  { key: "gamepad", name: "Игры", Icon: Gamepad2 },
  { key: "burger", name: "Угощение", Icon: Utensils },
  { key: "dice", name: "Настолка", Icon: Dice5 },
  { key: "heart", name: "Любовь", Icon: Heart },
  { key: "shopping", name: "Покупки", Icon: ShoppingBag },
  { key: "cake", name: "Сладость", Icon: Cake },
  { key: "movie", name: "Кино", Icon: Clapperboard },
  { key: "car", name: "Машинка", Icon: CarFront },
  { key: "hotwheels", name: "Hot Wheels", Icon: CarFront },
];

const EXAMPLE_WISHES: Wish[] = [
  { text: "10 рублей на карманные расходы", palette: 0, art: "sparkles" },
  { text: "Дополнительные 30 минут на использование гаджетов", palette: 1, art: "gamepad" },
  { text: "Фастфуд на ужин", palette: 2, art: "burger" },
  { text: "Игра в любую настолку всей семьёй", palette: 3, art: "dice" },
  { text: "На отмену наказания", palette: 4, art: "heart" },
  { text: "50 рублей на хотелки на Wildberries", palette: 5, art: "shopping" },
  { text: "Купон на покупку любимой сладости", palette: 0, art: "cake" },
  { text: "День без школы", palette: 1, art: "sparkles" },
  { text: "Поход в кино", palette: 2, art: "movie" },
  { text: "Всей семьёй на пикник", palette: 3, art: "heart" },
  { text: "50 рублей на набор Lego", palette: 4, art: "gift" },
  { text: "Повтор одного желания", palette: 5, art: "sparkles" },
  { text: "Купон на покупку машинки Hot Wheels", palette: 0, art: "hotwheels" },
];

const INITIAL: Book = {
  completed: [],
  title: "13 желаний",
  count: 13,
  coverTitle: "Чековая книжка желаний",
  recipient: "",
  issued: "",
  validFrom: "",
  validUntil: "",
  coverPalette: 0,
  rules: [
    "Чеки могут быть использованы в любом порядке.",
    "В день можно использовать не более одного чека.",
    "Для исполнения отрывная часть чека передаётся дарителю.",
  ],
  wishes: EXAMPLE_WISHES,
};

type ProjectTheme = {
  name: string;
  group: "Для кого" | "По какому поводу";
  title: string;
  coverTitle: string;
  template: Template;
  pattern: Pattern;
  colors: [string, string, string];
  wishes: [string, Art][];
};

const MAGIC_COLORS: ProjectTheme["colors"] = ["#f3e4bc", "#512b49", "#372637"];
const ANTIQUE_COLORS: ProjectTheme["colors"] = ["#f4e5c9", "#674330", "#3e2c22"];

function templateColors(template?: Template) {
  const colors = template === "magic" ? MAGIC_COLORS : template === "antique" ? ANTIQUE_COLORS : null;
  return colors ? { backgroundColor: colors[0], accentColor: colors[1], textColor: colors[2] } : {};
}

const PROJECT_THEMES: ProjectTheme[] = [
  { name: "Для мальчика", group: "Для кого", title: "Книжка приключений", coverTitle: "Вперёд, за приключениями!",
    template: "ticket", pattern: "stars", colors: ["#d9eaff", "#2664a0", "#253456"],
    wishes: [["Выбрать семейную настолку", "dice"], ["Получить 30 дополнительных минут за игрой", "gamepad"],
      ["Устроить гонки машинок", "car"], ["Выбрать фастфуд на ужин", "burger"],
      ["Построить что угодно из LEGO вместе", "gift"], ["Отправиться на прогулку по своему маршруту", "sparkles"]] },
  { name: "Для девочки", group: "Для кого", title: "Книжка открытий", coverTitle: "Время удивительных открытий",
    template: "ribbon", pattern: "color-dots", colors: ["#eee0ff", "#75479d", "#38254f"],
    wishes: [["Выбрать семейный фильм", "movie"], ["Устроить вечер с подругой", "heart"],
      ["Испечь десерт вместе", "cake"], ["Придумать квест для всей семьи", "dice"],
      ["Выбрать небольшой подарок", "gift"], ["Отправиться на фотоохоту в парк", "sparkles"]] },
  { name: "Для любимого", group: "Для кого", title: "Для нас двоих", coverTitle: "Наши маленькие приключения",
    template: "ticket", pattern: "waves", colors: ["#f5e5cb", "#28475d", "#253456"],
    wishes: [["Завтрак с любимым блюдом", "burger"], ["Свидание по твоему сценарию", "heart"],
      ["Вечер с фильмом на твой выбор", "movie"], ["Ужин, который я приготовлю", "burger"],
      ["Поездка в место, где мы ещё не были", "car"], ["Повтор нашего любимого свидания", "heart"]] },
  { name: "Для любимой", group: "Для кого", title: "Маленькие радости для тебя", coverTitle: "Любимой",
    template: "frame", pattern: "hearts", colors: ["#fae5ea", "#963c57", "#562636"],
    wishes: [["Кофе и завтрак в постель", "cake"], ["Вечер без домашних дел", "sparkles"],
      ["Прогулка с кофе и десертом", "cake"], ["Свидание, которое я организую", "heart"],
      ["Любимые цветы в обычный день", "gift"], ["День, когда всё идёт по твоему плану", "sparkles"]] },
  { name: "Для всей семьи", group: "Для кого", title: "Время вместе", coverTitle: "Семейная книжка желаний",
    template: "classic", pattern: "dots", colors: ["#e7edd5", "#486641", "#314939"],
    wishes: [["Пикник всей семьёй", "burger"], ["Домашний кинотеатр с попкорном", "movie"],
      ["Вечер настольных игр", "dice"], ["Пицца своими руками", "burger"],
      ["Семейная прогулка без телефонов", "heart"], ["Повтор любимого семейного дня", "sparkles"]] },
  { name: "Новый год", group: "По какому поводу", title: "Зимние желания", coverTitle: "С Новым годом!",
    template: "newyear", pattern: "snowflakes", colors: ["#dcece5", "#285848", "#254636"],
    wishes: [["Какао и зимний фильм", "movie"], ["Прогулка за новогодними огнями", "sparkles"],
      ["Испечь и украсить печенье", "cake"], ["Выбрать ёлочную игрушку", "gift"],
      ["Поход на каток или снежную прогулку", "sparkles"], ["Завтрак в пижаме всей семьёй", "burger"]] },
  { name: "День рождения", group: "По какому поводу", title: "Сегодня твой день", coverTitle: "С днём рождения!",
    template: "birthday", pattern: "confetti", colors: ["#fff2cd", "#ad4671", "#502242"],
    wishes: [["Выбрать праздничный завтрак", "burger"], ["Заказать любимый десерт", "cake"],
      ["Выбрать музыку на праздник", "sparkles"], ["Устроить игру для гостей", "dice"],
      ["Отправиться на прогулку или в кино", "movie"], ["Продлить праздник ещё на один вечер", "gift"]] },
  { name: "Без повода", group: "По какому поводу", title: "Просто так", coverTitle: "Книжка маленьких радостей",
    template: "minimal", pattern: "waves", colors: ["#f9ebdd", "#ad513d", "#3f394f"],
    wishes: [["Принести любимый напиток", "burger"], ["Позвать на прогулку", "sparkles"],
      ["Приготовить ужин вместе", "burger"], ["Угостить любимой сладостью", "cake"],
      ["Помочь с делом, которое давно откладывалось", "heart"], ["Устроить вечер по твоему выбору", "gift"]] },
  { name: "Школа магии", group: "По какому поводу", title: "Тайны школы магии", coverTitle: "Книга заклинаний",
    template: "magic", pattern: "stars", colors: MAGIC_COLORS,
    wishes: [["Получить письмо с приглашением в школу магии", "gift"], ["Устроить вечер волшебного кино", "movie"],
      ["Сварить зелье из любимых ягод", "burger"], ["Найти тайник по карте звёзд", "sparkles"],
      ["Сыграть в настолку при свете фонариков", "dice"], ["Испечь печенье в форме звёзд", "cake"]] },
  { name: "Старинная книга", group: "По какому поводу", title: "Том заветных желаний", coverTitle: "Книга маленьких чудес",
    template: "antique", pattern: "plain", colors: ANTIQUE_COLORS,
    wishes: [["Выбрать книгу и почитать её вместе", "heart"], ["Устроить чаепитие с домашним пирогом", "cake"],
      ["Написать друг другу письма от руки", "gift"], ["Отправиться на прогулку по старому городу", "sparkles"],
      ["Пересмотреть любимый фильм", "movie"], ["Устроить вечер настольных игр", "dice"]] },
];

function themeDraft(theme?: ProjectTheme): Book {
  if (!theme) return { ...structuredClone(INITIAL), title: "", count: 1, wishes: [makeWish(0)] };

  const { title, coverTitle, template, pattern, colors, wishes } = theme;
  const [backgroundColor, accentColor, textColor] = colors;
  return {
    ...structuredClone(INITIAL), title, coverTitle, template, pattern, backgroundColor, accentColor, textColor,
    count: wishes.length,
    wishes: wishes.map(([text, art]) => ({ text, art, palette: 0 })),
  };
}

function makeWish(index: number): Wish {
  return { text: "", palette: index % PALETTES.length, art: "sparkles" };
}

function countTitle(count: number) {
  const lastTwo = count % 100;
  const last = count % 10;
  const noun = lastTwo >= 11 && lastTwo <= 14 ? "желаний" : last === 1 ? "желание" : last >= 2 && last <= 4 ? "желания" : "желаний";
  return `${count} ${noun}`;
}

function dateLabel(value: string) {
  if (!value) return "";
  const parts = value.split("-");
  return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : value;
}

function EditableIcon({ image, layout, onChange }: {
  image: string;
  layout: IconLayout;
  onChange?: (layout: IconLayout) => void;
}) {
  const drag = useRef<{ pointer: number; x: number; y: number; width: number; height: number;
    radiusX: number; radiusY: number; layout: IconLayout; resize: boolean } | null>(null);
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

  return (
    <div className={onChange ? "custom-art custom-art--editable" : "custom-art"}
      style={{
        left: `${50 + layout.x}%`, top: `${50 + layout.y}%`,
        width: `${85 * layout.size / 100}%`, height: `${78 * layout.size / 100}%`,
      }}
      onPointerDown={onChange ? (event) => {
        if (!event.isPrimary || event.button !== 0) return;
        const box = event.currentTarget.parentElement!.getBoundingClientRect();
        const icon = event.currentTarget.getBoundingClientRect();
        const resize = event.target instanceof Element && !!event.target.closest(".icon-resize");
        drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY,
          width: box.width, height: box.height, radiusX: icon.width / 2, radiusY: icon.height / 2,
          layout, resize };
        event.currentTarget.setPointerCapture(event.pointerId);
      } : undefined}
      onPointerMove={(event) => {
        const start = drag.current;
        if (!onChange || !start || start.pointer !== event.pointerId) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (start.resize) {
          const scale = 1 + (dx * start.radiusX + dy * start.radiusY) /
            (start.radiusX ** 2 + start.radiusY ** 2);
          onChange({ ...start.layout, size: clamp(Math.round(start.layout.size * scale), 25, 150) });
        } else {
          onChange({ ...start.layout, x: clamp(start.layout.x + dx / start.width * 100, -35, 35),
            y: clamp(start.layout.y + dy / start.height * 100, -50, 50) });
        }
      }}
      onLostPointerCapture={() => { drag.current = null; }}
      onKeyDown={onChange ? (event) => {
        const offset = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
        if (!offset) return;
        event.preventDefault();
        if (event.target !== event.currentTarget) {
          onChange({ ...layout, size: clamp(layout.size + (offset[0] || offset[1]) * 5, 25, 150) });
        } else {
          onChange({ ...layout, x: clamp(layout.x + offset[0] * 2, -35, 35),
            y: clamp(layout.y + offset[1] * 2, -50, 50) });
        }
      } : undefined}
      tabIndex={onChange ? 0 : undefined}
      aria-label={onChange ? "Переместить иконку стрелками" : undefined}
    >
      <img src={image} alt="" draggable={false} />
      {onChange && <button type="button" className="icon-resize" aria-label="Изменить размер иконки стрелками" />}
    </div>
  );
}

function CardArt({ art, accent, image, layout = DEFAULT_ICON_LAYOUT, onChange }: {
  art: Art;
  accent: string;
  image?: string;
  layout?: IconLayout;
  onChange?: (layout: IconLayout) => void;
}) {
  if (image) return <EditableIcon image={tintCatalogIcon(image, accent)} layout={layout} onChange={onChange} />;
  if (art === "hotwheels") {
    return <img className="hotwheels-logo" src="/hot-wheels-logo.png" alt="Hot Wheels" />;
  }
  const Icon = ART_OPTIONS.find((option) => option.key === art)?.Icon ?? Sparkles;
  return (
    <span className="art-symbol" style={{ color: accent }}>
      <Icon strokeWidth={1.6} aria-hidden="true" />
    </span>
  );
}

function PatternArtwork({ pattern, density, seed }: { pattern: Pattern; density: number; seed: number }) {
  if (pattern === "plain") return null;
  let state = seed >>> 0;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  return (
    <svg className="pattern-artwork" viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true">
      {Array.from({ length: Math.min(100, Math.max(8, density)) }, (_, index) => {
        const x = 4 + random() * 292;
        const y = 4 + random() * 192;
        const angle = random() * 360;
        const size = 2 + random() * 2;
        const color = ["#e16d91", "#e7b441", "#58aca4", "#8c79bd"][index % 4];
        return (
          <g key={index} transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}
            fill="none" stroke="currentColor" strokeWidth=".45">
            {pattern === "snowflakes" ? <path d="M0-2v4M-1.73-1l3.46 2m-3.46 0 3.46-2M-.7-1.6 0-1l.7-.6m-1.4 3.2L0 1l.7.6" /> :
              pattern === "stars" ? <path fill="currentColor" stroke="none" d="m0-2 .6 1.3 1.4.2-1 1 .2 1.5L0 1.3-1.2 2l.2-1.5-1-1 1.4-.2Z" /> :
              pattern === "hearts" ? <path fill="currentColor" stroke="none" d="M0 1.8C-4-.5-1.5-3 0-1.2 1.5-3 4-.5 0 1.8Z" /> :
              pattern === "waves" ? <path d="M-3 0Q-1.5-2 0 0T3 0" /> :
              pattern === "confetti" ? <path stroke={color} strokeWidth="1" d="M-1-1 1 1" /> :
              <circle r="1" fill={pattern === "color-dots" ? color : "currentColor"} stroke="none" />}
          </g>
        );
      })}
    </svg>
  );
}

function imageBackground(wish: Wish | undefined, template: Template | undefined) {
  return wish?.imageBackground ?? { enabled: template !== "minimal", color: "#ffffff", opacity: 100 };
}

function BookCard({ book, kind, wishIndex = 0, onIconChange }: { book: Book; kind: "cover" | "rules" | "wish"; wishIndex?: number; onIconChange?: (layout: IconLayout) => void }) {
  const wish = book.wishes[wishIndex] ?? makeWish(wishIndex);
  const palette = PALETTES[kind === "wish" ? wish.palette : book.coverPalette] ?? PALETTES[0];
  const appearance = { ...templateColors(book.template), ...book, ...book.pageAppearance?.[kind === "wish" ? `wish-${wishIndex}` : kind] };
  const accent = appearance.accentColor ?? book.accentColor ?? PALETTES[book.coverPalette]?.accent ?? palette.accent;
  const { width, height } = getPrintFormat(book.printFormat);
  const backdrop = imageBackground(wish, book.template);
  const backdropColor = backdrop.enabled ? backdrop.color + Math.round(backdrop.opacity * 255 / 100).toString(16).padStart(2, "0") : "transparent";
  const headline = wish.text.trim() || "Ваше желание";
  return (
    <article
      className={`book-card book-card--${kind} template-${book.template ?? "classic"} generated-pattern`}
      style={{ aspectRatio: `${width} / ${height}`, backgroundColor: appearance.backgroundColor ?? PALETTES[book.coverPalette]?.bg ?? palette.bg, color: appearance.textColor ?? "#253456", ["--card-accent" as string]: accent, ["--card-soft" as string]: palette.soft }}
      aria-label={kind === "cover" ? "Обложка" : kind === "rules" ? "Правила" : `Чек: ${headline}`}
    >
      {appearance.backgroundImage && <img className="card-background" src={appearance.backgroundImage}
        style={{ opacity: (appearance.backgroundOpacity ?? 28) / 100 }} alt="" />}
      <PatternArtwork pattern={book.pattern ?? (book.template === "magic" ? "stars" : "plain")} density={book.patternDensity ?? 36}
        seed={book.patternSeed ?? 42} />
      <div className="card-main">
        {kind === "cover" && (
          <>
            <div className="card-pill">ПОДАРОК ДЛЯ {book.recipient.trim() || "ТЕБЯ"}</div>
            <div className="cover-heading">{book.coverTitle.trim() || "Чековая книжка желаний"}</div>
            <div className="cover-count">{book.title.trim() || `${book.count} желаний`}</div>
            {(book.issued || book.validFrom || book.validUntil) && (
              <div className="cover-dates">
                {book.issued && <span>Выдана: {dateLabel(book.issued)}</span>}
                {(book.validFrom || book.validUntil) && (
                  <span>Действует{book.validFrom && ` с ${dateLabel(book.validFrom)}`}{book.validUntil && ` до ${dateLabel(book.validUntil)}`}</span>
                )}
              </div>
            )}
          </>
        )}
        {kind === "rules" && (
          <>
            <div className="card-pill">ВАЖНО ЗНАТЬ</div>
            <div className="rules-heading">Правила игры</div>
            <div className="rules-list">
              {book.rules.filter((rule) => rule.trim()).map((rule, index) => (
                <div className="printed-rule" key={`${index}-${rule}`}>
                  <span>{index + 1}</span>
                  <p>{rule}</p>
                </div>
              ))}
            </div>
          </>
        )}
        {kind === "wish" && (
          <>
            <div className="card-pill">ЧЕК ЖЕЛАНИЯ</div>
            <div className={`wish-heading ${headline.length > 63 ? "wish-heading--small" : headline.length > 42 ? "wish-heading--medium" : ""}`}>{headline}</div>
            <div className="art-oval" style={{ backgroundColor: backdropColor }}><CardArt art={wish.art} accent={accent} image={wish.image} layout={wish.iconLayout} onChange={onIconChange} /></div>
            <div className="wish-footer">
              {book.validUntil && <span>Действителен до {dateLabel(book.validUntil)}</span>}
              <span>Использован: <i /></span>
            </div>
          </>
        )}
      </div>
      <aside className="card-stub">
        <div className="stub-top">{kind === "wish" ? "ОТРЫВНОЙ ЧЕК" : kind === "rules" ? "ПРАВИЛА" : "ЖЕЛАНИЯ"}</div>
        {book.template === "magic" ? <WandSparkles className="stub-star" aria-hidden="true" />
          : book.template === "antique" ? <BookMarked className="stub-star" aria-hidden="true" />
          : <Star className="stub-star" fill="currentColor" stroke="none" aria-hidden="true" />}
        <div className="stub-title">{kind === "wish" ? headline : kind === "rules" ? "Как использовать чеки" : book.title || "Книга желаний"}</div>
        <div className="stub-bottom">{kind === "wish" ? "ПЕРЕДАТЬ ДАРИТЕЛЮ" : kind === "rules" ? "ЧИТАЙ И МЕЧТАЙ" : "СДЕЛАНО С ЛЮБОВЬЮ"}</div>
      </aside>
    </article>
  );
}

function ImagePicker({ label, image, onChange, maxKb = 100, svgOnly = false }: {
  label: string;
  image?: string;
  maxKb?: number;
  svgOnly?: boolean;
  onChange: (value?: string) => void;
}) {
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  return (
    <div className="field">
      <button type="button" className="secondary-button" onClick={() => fileInput.current?.click()}>
        {label}
      </button>
      <input ref={fileInput} hidden type="file" accept={svgOnly ? ".svg,image/svg+xml" : "image/png,image/jpeg,image/webp,image/gif,image/svg+xml"}
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          if (svgOnly) {
            try {
              if (file.size > maxKb * 1000 || !/\.svg$/i.test(file.name)) throw new Error();
              const svg = new DOMParser().parseFromString(await file.text(), "image/svg+xml");
              if (svg.documentElement.localName !== "svg" ||
                  svg.documentElement.namespaceURI !== "http://www.w3.org/2000/svg" ||
                  svg.querySelector("parsererror")) throw new Error();
            } catch {
              setError(`Выберите корректный SVG до ${maxKb} КБ.`);
              return;
            }
          } else if (file.size > maxKb * 1000 || !/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(file.type)) {
            setError("Выберите PNG, JPEG, WebP, GIF или SVG до " + maxKb + " КБ.");
            return;
          }
          setError("");
          const reader = new FileReader();
          reader.onload = () => onChange(String(reader.result));
          reader.onerror = () => setError("Не удалось прочитать изображение.");
          reader.readAsDataURL(svgOnly ? new Blob([file], { type: "image/svg+xml" }) : file);
        }}
      />
      {image && <button className="text-button" type="button" onClick={() => onChange(undefined)}>Убрать изображение</button>}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}

const WISH_ICONS: Record<string, string> = {
  "Подарок": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M3 10h18v4H3z M5 14v7h14v-7 M12 9v12 M12 9C5 9 5 3 8 3c2 0 3 4 4 6 1-2 2-6 4-6 3 0 3 6-4 6Z'/></svg>",
  "Торт": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M3 20h18 M5 20v-8h14v8 M5 15q2 3 4 0 3 3 6 0 2 3 4 0 M9 12V8m6 4V8 M9 6V4m6 2V3'/></svg>",
  "Свеча": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M8 21V11h8v10H8Z M12 9c-4-1-2-5 1-7-1 3 3 5-1 7Z M6 21h12'/></svg>",
  "Воздушный шар": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M12 17c-5 0-8-4-8-8a8 8 0 0 1 16 0c0 4-3 8-8 8Zm0 0-2 2h4Zm0 2q-3 2 0 4 M7 9q0-3 3-4'/></svg>",
  "Конфетти": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M4 21l4-13 9 9-13 4Zm2-7 5 5 M12 7q0-3 3-4m2 8q3 0 4-3m-3 7 3 1 M18 4l2 1m-4 2 1 1'/></svg>",
  "Фейерверк": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M12 12V3m0 9 6-7m-6 7 9-1m-9 1 6 6m-6-6v9m0-9-6 6m6-6-9-1m9 1L6 5 M3 4h1m16 0h1m-1 16h1m-18 0h1'/></svg>",
  "Корона": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M3 7l5 4 4-7 4 7 5-4-2 12H5L3 7Zm3 9h12m-7-2h2'/></svg>",
  "Звезда": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Zm-2 11 2 2 3-4'/></svg>",
  "Волшебная палочка": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M4 20l12-12 3 3L7 23 4 20Zm9-9 3 3 M5 4v6m-3-3h6m10-5v4m-2-2h4m1 12v4m-2-2h4'/></svg>",
  "Сердце": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M12 21 4 13C-2 6 7 1 12 7c5-6 14-1 8 6l-8 8Zm-7-9h4l2-3 2 6 2-3h4'/></svg>",
  "Пицца": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M3 5q9-6 18 0L12 22 3 5Zm2 3q7-4 14 0 M9 9h.1m5 2h.1m-3 4h.1'/></svg>",
  "Бургер": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M3 10a9 7 0 0 1 18 0H3Zm0 4q2-3 5 0t5 0 5 0 3 0 M4 17h16v3H4z M9 7h.1m5-1h.1'/></svg>",
  "Картофель фри": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M5 11l3 10h8l3-10H5Zm2 0L6 4h3l1 7m1 0V2h3v9m1 0 2-7h3l-2 7 M10 16h4'/></svg>",
  "Мороженое": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M6 12l6 10 6-10 M6 12a3 3 0 0 1-1-6 7 7 0 0 1 14 0 3 3 0 0 1-1 6H6Zm3 2 6 4m0-4-5 4'/></svg>",
  "Конфета": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M8 8q4-4 8 0v8q-4 4-8 0V8Zm0 1L2 6v12l6-3m8-6 6-3v12l-6-3 M9 12h6'/></svg>",
  "Печенье": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M20 13a9 9 0 1 1-9-10q0 4 4 4 0 5 5 6Z M7 10h.1m4 4h.1m-4 3h.1m9-2h.1'/></svg>",
  "Пончик": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18Zm0 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z M6 9l1 1m9-4 1 1m1 8 1-1m-8 4h1'/></svg>",
  "Какао": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M4 9h13v7q0 4-4 4H8q-4 0-4-4V9Zm13 2h2a3 3 0 0 1 0 6h-2 M7 5q2-1 0-3m5 3q2-1 0-3 M2 22h18'/></svg>",
  "Клубника": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M12 8q9-5 9 2 0 6-9 12Q3 16 3 10q0-7 9-2Zm0 0q-5-1-4-5 3 0 4 3 1-3 4-3 1 4-4 5Zm-4 4h.1m8 0h.1m-4 4h.1'/></svg>",
  "Попкорн": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M5 10h14l-2 11H7L5 10Zm4 1 1 9m5-9-1 9 M5 10q-4-4 1-5 0-4 4-2 2-4 5 0 4-2 5 3 3 1-1 4'/></svg>",
  "Геймпад": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M7 7h10q3 0 4 5l1 5q0 3-3 2l-4-3H9l-4 3q-3 1-3-2l1-5q1-5 4-5Zm-2 5h5m-2-2v4m8-3h.1m3 2h.1'/></svg>",
  "Игральный кубик": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M4 7l8-4 8 4v10l-8 4-8-4V7Zm0 0 8 4 8-4m-8 4v10 M8 13h.1m8 2h.1m-4-8h.1'/></svg>",
  "Пазл": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M3 4h7v3a2 2 0 1 0 4 0V4h7v7h-3a2 2 0 1 0 0 4h3v6h-7v-3a2 2 0 1 0-4 0v3H3v-7h3a2 2 0 1 0 0-4H3V4Z'/></svg>",
  "Конструктор": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M3 10l11-5 7 4v8l-11 5-7-4v-8Zm0 0 7 4 11-5m-11 5v8 M6 8V5l3-1 2 1v2m3-2V2l3 1v3'/></svg>",
  "Машинка": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M3 15v-4l4-1 3-5h6l3 5 2 2v3h-3m-4 0H9m-4 0H3m6 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm9 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM8 10h11m-6-5v5'/></svg>",
  "Ракета": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M9 15C8 9 12 4 21 3c-1 9-6 13-12 12Zm0 0-4 2v-5l4-2m0 5-2 4h5l2-4m1-6h.1 M3 21l3-3'/></svg>",
  "Бумажный самолёт": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M2 10l20-7-7 19-4-8-9-4Zm9 4L22 3m-11 11-2 5 4-2'/></svg>",
  "Кинохлопушка": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M4 10h17v11H4z M4 10 2 6l17-4 2 4-17 4Zm3-5 3 3m3-5 3 3 M10 13v5l5-2.5-5-2.5Z'/></svg>",
  "Наушники": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M4 14v-3a8 8 0 0 1 16 0v3 M4 13h3v7H4a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2Zm13 0h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3v-7Z'/></svg>",
  "Фотоаппарат": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M3 8h5l2-3h4l2 3h5v12H3z M12 10a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm6 1h.1'/></svg>",
  "Воздушный змей": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M12 2l7 9-7 8-7-8 7-9Zm0 0v17m-7-8h14m-7 8q-2 3 3 4m-1-3 3 1'/></svg>",
  "Велосипед": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M7 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm15 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM4 17l5-8 4 8H4m9 0 4-6m2 6L16 6h3 M7 9h4'/></svg>",
  "Самокат": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M7 19h12l-4-14h4 M7 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm14 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z'/></svg>",
  "Футбольный мяч": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 5 4 3-2 5h-4l-2-5 4-3Zm0 0V3m4 8 5-1m-7 6 3 4m-7-4-3 4m1-9-5-1'/></svg>",
  "Пикник": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M3 11h18l-2 9H5z M7 11a5 6 0 0 1 10 0 M8 14v3m4-3v3m4-3v3'/></svg>",
  "Палатка": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M2 20 12 4l10 16H2Zm5 0 5-9 5 9M10 4l2 3 2-3'/></svg>",
  "Компас": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-4 13 2-6 6-2-2 6-6 2Zm2-6 4 4'/></svg>",
  "Рюкзак": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M5 11q0-5 5-5h4q5 0 5 5v10H5V11Zm4-5V4q3-4 6 0v2M8 14h8v4H8z M5 12H3v6h2m14-6h2v6h-2'/></svg>",
  "Дерево": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M12 21v-6m-3 6h6 M7 14a4 4 0 0 1-1-8 6 6 0 0 1 12 0 4 4 0 0 1-1 8H7Z'/></svg>",
  "Цветок": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M12 10C8 6 11 2 14 4c2 1 2 3 1 5 5-2 7 3 4 5-2 1-4 0-5-1 1 4-4 6-6 2-1-2 0-3 1-4-5 1-6-4-3-5 2-1 4 0 6 4Zm0 6v6m0-2 5-2'/></svg>",
  "Радуга": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M2 17a10 10 0 0 1 20 0m-17 0a7 7 0 0 1 14 0m-11 0a4 4 0 0 1 8 0 M2 17v3m20-3v3'/></svg>",
  "Солнце": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0-2V2m0 20v-3m7-7h3M2 12h3m12-5 2-2m-2 12 2 2m-12-2-2 2m2-12L5 5'/></svg>",
  "Луна": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M19 16A9 9 0 0 1 8 4a9 9 0 1 0 11 12Zm-2-12v6m-3-3h6m1 3v4m-2-2h4'/></svg>",
  "Книга": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M12 6Q8 2 3 4v15q5-2 9 2 4-4 9-2V4q-5-2-9 2v15 M6 8l3 1m-3 3 3 1m6-4 3-1m-3 5 3-1'/></svg>",
  "Карандаш": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M4 16 16 4l4 4L8 20l-5 1 1-5Zm10-10 4 4M4 16l4 4'/></svg>",
  "Палитра": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M13 21C3 22 0 11 5 6c5-6 16-4 16 2 0 4-6 2-6 6 0 2 4 5-2 7ZM7 10h.1m4-4h.1m5 1h.1m-9 8h.1'/></svg>",
  "Монета": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-2 13V8h3a2 2 0 0 1 0 4H9m0 2h5'/></svg>",
  "Пакет покупок": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M5 8h14l2 13H3L5 8Zm4 2V6a3 3 0 0 1 6 0v4 M9 15q3 3 6 0'/></svg>",
  "Ключ": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M8 4a5 5 0 1 0 4 8l8 8 2-2-2-2-2 1-2-2 1-2-4-4a5 5 0 0 0-5-5ZM7 8h.1'/></svg>",
  "Песочные часы": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke=\"currentColor\" stroke-width='1.45' stroke-linecap='round' stroke-linejoin='round'><path d='M5 3h14M5 21h14M7 3c0 6 1 6 5 9-4 3-5 3-5 9m10-18c0 6-1 6-5 9 4 3 5 3 5 9m-8-3 3-2 3 2'/></svg>"
};
const CATALOG_IMAGE_PREFIX = "data:image/svg+xml;charset=utf-8,";
const svgImage = (svg: string) => CATALOG_IMAGE_PREFIX + encodeURIComponent(svg);

function tintCatalogIcon(image: string, accent: string) {
  // Catalog icons are URL encoded. Uploaded files use base64 data URLs.
  return image.startsWith(CATALOG_IMAGE_PREFIX)
    ? image.replace(encodeURIComponent('stroke="currentColor"'), encodeURIComponent(`stroke="${accent}"`))
    : image;
}

function WishIconPicker({ accent, onSelect }: { accent: string; onSelect: (image: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const term = query.trim().toLocaleLowerCase("ru");
  const matches = Object.keys(WISH_ICONS).filter((name) => name.toLocaleLowerCase("ru").includes(term));

  return (
    <>
      <button type="button" className="text-button more-icons" aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}>Больше иконок</button>
      <dialog ref={dialog} className="icon-catalog-dialog" aria-labelledby="wish-icon-title">
        <div className="icon-field-heading">
          <h2 id="wish-icon-title">Каталог иконок</h2>
          <button type="button" className="text-button" aria-label="Закрыть"
            onClick={() => dialog.current?.close()}><X size={20} /></button>
        </div>
        <p>50 тематических иконок для книжки желаний.</p>
        <div className="field">
          <input aria-label="Поиск иконок" type="search" value={query} maxLength={80}
            placeholder="Найти иконку" onChange={(event) => setQuery(event.target.value)} />
        </div>
        {!matches.length ? <p>Иконки не найдены.</p> :
          <>
            <div className="art-picker">
              {matches.map((id) => {
                const image = svgImage(WISH_ICONS[id]);
                return (
                  <button key={id} type="button" className="art-choice" onClick={() => {
                    onSelect(image);
                    dialog.current?.close();
                  }}>
                    <img src={tintCatalogIcon(image, accent)} width={24} height={24} alt="" />
                    <span>{id}</span>
                  </button>
                );
              })}
            </div>
          </>}
      </dialog>
    </>
  );
}

const PROMO_SLIDES = [
  "Мастер желаний",
  "Настройки проекта",
  "Обложка и правила",
  "Редактор чеков",
  "Предпросмотр книжки",
  "Печать и сохранение PDF",
];

function ProjectThemes({ busy, error, onSelect }: { busy: boolean; error: string; onSelect: (book: Book) => void }) {
  return <div className="project-landing">
    <PublicHeader />
    <main className="theme-picker" aria-busy={busy}>
      <h1>Выберите тему книжки</h1>
      <p>Оформление и желания можно изменить в конструкторе.</p>
      {error && <p className="validation" role="alert">{error}</p>}
      {busy && <p role="status">Создаём проект…</p>}

      {(["Для кого", "По какому поводу"] as const).map(group => (
        <section key={group} className="theme-group">
          <h2>{group}</h2>
          <div className="theme-grid">
            {PROJECT_THEMES.filter(theme => theme.group === group).map(theme => {
              const draft = themeDraft(theme);
              return <div key={theme.name} className="theme-option">
                <div className="theme-cover" aria-hidden="true"><BookCard book={draft} kind="cover" /></div>
                <h3>{theme.name}</h3>
                <p className="theme-example">{draft.wishes[0].text}</p>
                <span className="theme-count">{countTitle(draft.count)}</span>
                <button type="button" className="secondary-button" aria-label={"Выбрать тему: " + theme.name}
                  disabled={busy} onClick={() => onSelect(draft)}>Выбрать <ArrowRight size={16} aria-hidden="true" /></button>
              </div>;
            })}
          </div>
        </section>
      ))}
      <section className="theme-custom">
        <div><h2>Свой вариант</h2><p>Пустая карточка для первого желания и стандартная обложка.</p></div>
        <button type="button" className="primary-button" disabled={busy} onClick={() => onSelect(themeDraft())}>
          Создать проект <ArrowRight size={16} aria-hidden="true" />
        </button>
      </section>
    </main>
    <SiteFooter />
  </div>;
}

function ProjectLanding({ price }: { price: string }) {
  const [slide, setSlide] = useState(0);
  const [autoplay, setAutoplay] = useState(true);

  useEffect(() => {
    if (!autoplay) return;
    const timer = window.setInterval(() => {
      setSlide((current) => (current + 1) % PROMO_SLIDES.length);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [autoplay]);
  const move = (offset: number) =>
    setSlide((current) => (current + offset + PROMO_SLIDES.length) % PROMO_SLIDES.length);

  return (
    <>
    <main className="project-landing">
      <PublicHeader />
      <div className="landing-hero">
        <section className="landing-copy">
          <p className="eyebrow">ПОДАРОК С ХАРАКТЕРОМ</p>
          <h1>Маленькие чеки для больших радостей</h1>
          <p>Создайте чековую книжку для близкого человека. Придумайте желания, оформите карточки и распечатайте подарок или сохраните его в PDF.</p>
          <a className="primary-button landing-cta" href="/projects/new">
            Новый проект <ArrowRight size={19} aria-hidden="true" />
          </a>
          <div className="landing-price">
            Создавайте и редактируйте книжку бесплатно.<br />
            Оплата только за скачивание PDF — <strong>{price}&nbsp;<BynSymbol /></strong>.
          </div>
        </section>
        <section className="landing-slides" aria-label="Слайды о проекте">
          <figure>
            <div className="landing-slide-stack">
              {PROMO_SLIDES.map((title, index) => (
                <img key={title} src={`/promo-slide-${index + 1}.webp`} alt={title}
                  aria-hidden={slide !== index} className={slide === index ? "is-current" : undefined}
                  width={1280} height={720} decoding="async" />
              ))}
            </div>
            <figcaption aria-live={autoplay ? "off" : "polite"}>{PROMO_SLIDES[slide]} · {slide + 1} из {PROMO_SLIDES.length}</figcaption>
          </figure>
          <div className="landing-slide-controls">
            <button type="button" onClick={() => move(-1)} aria-label="Предыдущий слайд"><ArrowLeft size={18} /></button>
            <div className="landing-slide-dots" role="group" aria-label="Выбрать слайд">
              {PROMO_SLIDES.map((title, index) => (
                <button key={title} type="button" aria-label={title} aria-pressed={slide === index}
                  onClick={() => setSlide(index)}><span /></button>
              ))}
            </div>
            <button type="button" onClick={() => move(1)} aria-label="Следующий слайд"><ArrowRight size={18} /></button>
            <button type="button" onClick={() => setAutoplay((current) => !current)}
              aria-label={autoplay ? "Приостановить смену слайдов" : "Возобновить смену слайдов"}>
              <span aria-hidden="true">{autoplay ? "Ⅱ" : "▶"}</span>
            </button>
          </div>
        </section>
      </div>
    </main>
    <SiteFooter />
    </>
  );
}

function AppearanceEditor({ value, onChange, onReset, hasOverrides = false }: {
  value: PageAppearance;
  onChange: (patch: Partial<PageAppearance>) => void;
  onReset?: () => void;
  hasOverrides?: boolean;
}) {
  return (
    <div className="appearance-editor">
      <div className="date-grid">
        {([
          ["backgroundColor", "Фон", "#dff0ff"],
          ["accentColor", "Акцент", "#cc483b"],
          ["textColor", "Текст", "#253456"],
        ] as const).map(([key, label, fallback]) => (
          <label className="field" key={key}>{label}
            <input type="color" value={value[key] ?? fallback}
              onChange={(event) => onChange({ [key]: event.target.value })} />
          </label>
        ))}
      </div>
      <ImagePicker maxKb={500} label={onReset ? "Свой фон для карточки" : "Свой фон для всех страниц"}
        image={value.backgroundImage} onChange={(image) => onChange({ backgroundImage: image ?? "" })} />
      {value.backgroundImage && <label className="field">Прозрачность фонового изображения · {100 - (value.backgroundOpacity ?? 28)}%
        <input type="range" min={0} max={100} value={100 - (value.backgroundOpacity ?? 28)}
          onChange={(event) => onChange({ backgroundOpacity: 100 - Number(event.target.value) })} />
      </label>}
      {onReset && hasOverrides && <button type="button" className="text-button" onClick={onReset}>Вернуть оформление проекта</button>}
    </div>
  );
}

export default function Home({ priceMinor }: { priceMinor: number }) {
  const price = (priceMinor / 100).toFixed(2).replace(".", ",");
  const [book, setBook] = useState<Book>(INITIAL);
  const [step, setStep] = useState(0);
  const editorScroll = useRef<HTMLDivElement>(null);
  const [editorOpen, setEditorOpen] = useState(false);

  useEffect(() => {
    const reloadProject = () => window.location.reload();
    window.addEventListener("popstate", reloadProject);
    return () => window.removeEventListener("popstate", reloadProject);
  }, []);

  const [loaded, setLoaded] = useState(false);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState("Загрузка…");
  const [showMenu, setShowMenu] = useState(false);
  const [selectedPreview, setSelectedPreview] = useState(0);
  const [validation, setValidation] = useState("");
  const [invoice, setInvoice] = useState<{ id: string; status: string; amount: string; personal_account?: string; payment_url?: string | null; qr?: string; download?: string } | null>(null);
  const [promo, setPromo] = useState<{ code: string; amount_minor: number } | null>(null);
  const promoDialog = useRef<HTMLDialogElement>(null);
  const [promoCode, setPromoCode] = useState("");
  const [promoError, setPromoError] = useState("");
  const [promoBusy, setPromoBusy] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [paymentNotice, setPaymentNotice] = useState("");
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paidDownload, setPaidDownload] = useState<string | null>(null);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [copiedAccount, setCopiedAccount] = useState(false);
  useEffect(() => {
    if (!copiedAccount) return;
    const timer = window.setTimeout(() => setCopiedAccount(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedAccount]);
  useEffect(() => { setCopiedAccount(false); }, [invoice?.id]);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const printDialog = useRef<HTMLDialogElement>(null);

  const revision = useRef(1);
  const savedPayload = useRef("");
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const latest = useRef({ book, step });
  latest.current = { book, step };
  const [creatingProject, setCreatingProject] = useState(false);
  const renderOnly = typeof window !== "undefined" && window.location.search.includes("render_invoice=");

  async function api(path: string, options?: RequestInit) {
    const response = await fetch(path, { signal: AbortSignal.timeout(30000), ...options, headers: {
      "Accept": "application/json", "Content-Type": "application/json", ...options?.headers,
    } });
    const data = response.status === 204 ? null : await response.json();
    if (!response.ok) throw new Error(data?.message || "Ошибка соединения с сервером.");
    return data;
  }

  useEffect(() => {
    let active = true;
    async function load() {
      const params = new URLSearchParams(window.location.search);
      if (params.has("render_invoice")) {
        try {
          const data = await api((params.has("free") ? "/api/free-render/" : "/api/render/") + params.get("render_invoice") + "?" +
            new URLSearchParams({ expires: params.get("expires") || "", signature: params.get("signature") || "" }));
          if (!active) return;
          setBook({ ...INITIAL, ...data.book });
          setLoaded(true);
          setEditorOpen(true);
        } catch { if (active) setValidation("Не удалось загрузить печатную версию."); }
        return;
      }
      const match = window.location.pathname.match(/^\/projects\/([a-f0-9-]{36})$/i);
      if (!match) { setLoaded(true); return; }
      setEditorOpen(true);
      try {
        const data = await api("/api/projects/" + match[1]);
        if (!active) return;
        revision.current = data.revision;
        const normalized = { ...INITIAL, ...data.book };
        savedPayload.current = JSON.stringify({ book: normalized, step: data.step });
        setPaidDownload(data.download ?? null);
        setPromo(data.promo ?? null); setBook(normalized); setStep(data.step); setProjectId(data.id);
        setSaveStatus("Сохранено");
      } catch (error) {
        if (active) setValidation((error as Error).message);
      } finally { if (active) setLoaded(true); }
    }
    void load();
    return () => { active = false; };
  }, []);

  function saveProject() {
    if (!projectId || renderOnly || paidDownload) return Promise.resolve();
    const operation = queue.current.catch(() => {}).then(async () => {
      const payload = JSON.stringify(latest.current);
      if (payload === savedPayload.current) return;
      setSaveStatus("Сохранение…");
      try {
        const data = await api("/api/projects/" + projectId, {
          method: "PUT", body: JSON.stringify({ ...latest.current, revision: revision.current }),
        });
        revision.current = data.revision;
        savedPayload.current = payload;
        setSaveStatus("Сохранено");
      } catch (error) { setSaveStatus((error as Error).message); throw error; }
    });
    queue.current = operation;
    return operation;
  }

  useEffect(() => {
    if (!loaded || !projectId || renderOnly) return;
    const timer = window.setTimeout(() => { void saveProject().catch(() => {}); }, 700);
    return () => window.clearTimeout(timer);
  }, [book, step, loaded, projectId]);

  async function createProject(draft: Book) {
    if (creatingProject) return;
    setCreatingProject(true);
    try {
      await queue.current.catch(() => {});
      setValidation("");
      const data = await api("/api/projects", { method: "POST", body: JSON.stringify({ book: draft, step: 0 }) });
      revision.current = data.revision ?? 1;
      savedPayload.current = JSON.stringify({ book: draft, step: 0 });
      setPromo(null); setBook(draft); setStep(0); setInvoice(null);
      setProjectId(data.id); setLoaded(true); setEditorOpen(true); setSaveStatus("Сохранено");
      // Load the editor as a separate document so the theme picker analytics stay on the public page.
      window.location.replace("/projects/" + data.id);
    } catch (error) { setValidation((error as Error).message); }
    finally { setCreatingProject(false); }
  }

  async function deleteProject() {
    if (!projectId) return;
    try {
      await queue.current.catch(() => {});
      await api("/api/projects/" + projectId, { method: "DELETE" });
      window.location.assign("/");
    } catch (error) { setValidation((error as Error).message); deleteDialog.current?.close(); }
  }

  async function checkout() {
    reachMetrikaGoal("sale");
    setDownloadError("");
    printDialog.current?.showModal();
    setPaymentBusy(true); setPaymentError(""); setPaymentNotice(""); setInvoice(null);
    try {
      await saveProject();
      const data = await api("/api/projects/" + projectId + "/invoices", { method: "POST" });
      setInvoice(data);
      if (data.status === "paid" && data.download) window.location.reload();
    } catch (error) { setPaymentError((error as Error).message); }
    finally { setPaymentBusy(false); }
  }

  async function downloadPdf() {
    if ((!invoice?.download && !paidDownload) || downloadBusy) return;
    setDownloadBusy(true);
    setDownloadError("");
    try {
      const url = paidDownload
        ? (await api("/api/projects/" + projectId)).download
        : invoice?.download;
      if (!url) throw new Error("Не удалось получить ссылку на PDF.");
      const deadline = performance.now() + 180000;
      const fetchPdf = (poll = false) => fetch(url, {
        headers: { Accept: "application/pdf, application/json", ...(poll ? { "X-Pdf-Poll": "1" } : {}) },
        signal: AbortSignal.timeout(30000),
      });
      let response = await fetchPdf();
      while (response.status === 202) {
        if (performance.now() >= deadline) {
          throw new Error("PDF ещё готовится. Нажмите «Скачать PDF» чуть позже.");
        }
        await new Promise(resolve => window.setTimeout(resolve, 2000));
        response = await fetchPdf(true);
      }
      if (response.status === 403) {
        throw new Error("Ссылка на PDF больше не действует. Закройте окно и откройте скачивание снова.");
      }
      if (!response.ok || !response.headers.get("Content-Type")?.startsWith("application/pdf")) {
        throw new Error("Не удалось подготовить PDF. Попробуйте ещё раз.");
      }
      const fileUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = fileUrl;
      link.download = "wishbook-" + projectId + ".pdf";
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 60000);
    } catch (error) {
      setDownloadError(error instanceof Error && error.name === "TimeoutError"
        ? "Подготовка PDF заняла слишком много времени. Попробуйте ещё раз."
        : error instanceof Error && error.name !== "TypeError"
          ? error.message : "Не удалось скачать PDF. Проверьте соединение и попробуйте ещё раз.");
    } finally {
      setDownloadBusy(false);
    }
  }

  async function checkPayment() {
    if (!invoice) return;
    setPaymentBusy(true); setPaymentError(""); setPaymentNotice("");
    try {
      const updated = await api("/api/projects/" + projectId + "/invoices/" + invoice.id);
      setInvoice(updated);
      if (updated.status === "paid" && updated.download) window.location.reload();
      setPaymentNotice(updated.status === "pending" ? "Оплата пока не поступила. Если вы уже оплатили, повторите проверку чуть позже." : "");
    }
    catch (error) { setPaymentError((error as Error).message); }
    finally { setPaymentBusy(false); }
  }

  const finalStep = 3 + book.count;
  const currentStep = Math.min(step, finalStep);
  const completed = (book.completed ?? []).filter((page) => page < finalStep);
  const ready = completed.length === finalStep - 1;
  const isWishStep = currentStep >= 3 && currentStep < finalStep;
  const wishIndex = currentStep - 3;
  const wishBackdrop = imageBackground(book.wishes[wishIndex], book.template);
  const updateBackdrop = (patch: Partial<typeof wishBackdrop>) =>
    updateWish(wishIndex, { imageBackground: { ...wishBackdrop, ...patch } });
  const appearanceKey = currentStep === 1 ? "cover" : currentStep === 2 ? "rules" : `wish-${wishIndex}`;
  const currentAppearance = { ...book, ...book.pageAppearance?.[appearanceKey] };
  const appearanceDefaults: Required<PageAppearance> = {
    backgroundColor: PALETTES[book.coverPalette]?.bg ?? "#dff0ff",
    accentColor: PALETTES[book.coverPalette]?.accent ?? "#cc483b",
    textColor: "#253456",
    backgroundImage: "",
    backgroundOpacity: 28,
    ...templateColors(book.template),
  };
  const hasAppearanceOverrides = (Object.keys(appearanceDefaults) as (keyof PageAppearance)[])
    .some((key) => (currentAppearance[key] ?? appearanceDefaults[key]) !==
      (book[key] ?? appearanceDefaults[key]));
  const wishAccent = currentAppearance.accentColor ?? PALETTES[book.coverPalette]?.accent ?? PALETTES[0].accent;
  const progress = Math.round((currentStep / finalStep) * 100);
  const previewItems = useMemo(() => ["cover", "rules", ...Array.from({ length: book.count }, () => "wish")] as ("cover" | "rules" | "wish")[], [book.count]);

  function update<K extends keyof Book>(key: K, value: Book[K]) {
    setBook((previous) => ({ ...previous, [key]: value }));
  }

  function updateCount(next: number) {
    const count = Math.min(30, Math.max(1, Math.trunc(next) || 1));
    setBook((previous) => ({
      ...previous,
      count,
      wishes: Array.from({ length: Math.max(count, previous.wishes.length) }, (_, index) => previous.wishes[index] ?? makeWish(index)),
      title: previous.title === countTitle(previous.count) ? countTitle(count) : previous.title,
    }));
  }

  function updateWish(index: number, patch: Partial<Wish>) {
    setBook((previous) => {
      const wishes = [...previous.wishes];
      wishes[index] = { ...(wishes[index] ?? makeWish(index)), ...patch };
      return { ...previous, wishes };
    });
  }

  function updateRule(index: number, text: string) {
    setBook((previous) => ({ ...previous, rules: previous.rules.map((rule, i) => i === index ? text : rule) }));
  }

  function moveNext() {
    if (currentStep === 0 && !book.title.trim()) {
      setValidation("Введите название проекта, чтобы продолжить.");
      return;
    }
    if ((isWishStep && !book.wishes[wishIndex]?.text.trim()) ||
        (currentStep === 2 && !book.rules.some((rule) => rule.trim()))) {
      setValidation("Заполните страницу, чтобы продолжить.");
      return;
    }
    if (currentStep > 0 && !completed.includes(currentStep)) {
      update("completed", [...completed, currentStep]);
    }
    if (currentStep === finalStep - 1) setSelectedPreview(0);
    setValidation("");
    setStep(Math.min(finalStep, currentStep + 1));
    editorScroll.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goTo(next: number) {
    if (next > 0 && !book.title.trim()) {
      setValidation("Сначала укажите название проекта.");
      setStep(0);
      return;
    }
    if (next === finalStep) setSelectedPreview(0);
    setValidation("");
    setStep(Math.min(finalStep, Math.max(0, next)));
    setShowMenu(false);
    editorScroll.current?.scrollTo({ top: 0, behavior: "smooth" });
  }


  const printFormat = getPrintFormat(book.printFormat);
  const paperSize = `${printFormat.width}mm ${printFormat.height}mm`;
  const sectionTitle = currentStep === 0 ? "Новый проект" : currentStep === 1 ? "Обложка" : currentStep === 2 ? "Правила" : isWishStep ? `Желание ${wishIndex + 1}` : "Готово к печати";

  if (renderOnly && loaded) {
    const format = getPrintFormat(book.printFormat);
    return <>
      <style>{`@page { size: ${format.width}mm ${format.height}mm; margin: 0; }
        @media print { :root { --paper-width: ${format.width}mm; --paper-height: ${format.height}mm; } }`}</style>
      <div className="print-root" data-print-ready="true">
        <div className="print-page"><BookCard book={book} kind="cover" /></div>
        <div className="print-page"><BookCard book={book} kind="rules" /></div>
        {Array.from({ length: book.count }, (_, index) => <div className="print-page" key={index}>
          <BookCard book={book} kind="wish" wishIndex={index} />
        </div>)}
      </div>
    </>;
  }

  if (!editorOpen) {
    if (window.location.pathname === "/projects/new") {
      return <ProjectThemes busy={creatingProject} error={validation} onSelect={createProject} />;
    }
    return <><ProjectLanding price={price} />
      {validation && <p className="validation" role="alert">{validation}</p>}</>;
  }

  if (!loaded) return <p role="status">Загрузка проекта…</p>;
  if (!projectId && !renderOnly) return <div className="validation" role="alert">
    {validation || "Проект не найден."} <a href="/">На главную</a>
  </div>;

  const downloadAction = <>
    <button type="button" className="primary-button download-file" disabled={downloadBusy}
      aria-busy={downloadBusy} onClick={downloadPdf}>
      {downloadBusy ? <LoaderCircle className="payment-spinner" size={18} aria-hidden="true" />
        : <Download size={18} aria-hidden="true" />}
      {downloadBusy ? "Подготавливаем PDF…" : "Скачать PDF"}
    </button>
    {downloadError && <p className="validation" role="alert">{downloadError}</p>}
    <p className="download-bookmark-note">Добавьте эту страницу проекта в избранное, чтобы вернуться к книжке и снова скачать PDF.</p>
  </>;

  const downloadTicket = <div className="download-ticket">
          <span className="download-ticket-art" aria-hidden="true"><Gift size={30} /></span>
          <div><strong>{book.title}</strong><small>PDF для печати · {printFormat.label}</small></div>
          <span className="download-ticket-stub" aria-hidden="true"><Star size={18} fill="currentColor" /></span>
        </div>;

  if (paidDownload) {
    return (
      <div className="paid-project-page ym-hide-content">
        <header className="topbar">
          <div className="editor-brand">
            <a className="home-back" href="/" aria-label="Вернуться на главную"><ArrowLeft size={20} /></a>
            <div className="brand"><span className="brand-mark"><Star size={19} fill="currentColor" strokeWidth={1.5} /></span>Мастер желаний</div>
          </div>
          <div className="topbar-right"><span className="topbar-format">{printFormat.label} · горизонтально</span></div>
        </header>

        <main className="main-area paid-project-main">
          <section className="editor-panel paid-project-card">
            <h1>Ваша книжка готова!</h1>
            {downloadTicket}
            <div className="paid-project-actions">{downloadAction}</div>
          </section>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <>
      <div className="app-shell ym-hide-content">
        <header className="topbar">
          <div className="editor-brand"><a className="home-back" href="/" aria-label="Вернуться на главную" onClick={() => setShowMenu(false)}><ArrowLeft size={20} /></a><div className="brand"><span className="brand-mark"><Star size={19} fill="currentColor" strokeWidth={1.5} /></span><span>Мастер желаний</span></div></div>
          <div className="topbar-right"><span className="autosave"><span /> {saveStatus}</span><span className="topbar-divider" /><span className="topbar-format">{printFormat.label} · горизонтально</span></div>
          <button className="mobile-menu-button" type="button" onClick={() => setShowMenu(!showMenu)} aria-label="Открыть этапы"><Menu size={21} /></button>
        </header>

        {showMenu && <button className="sidebar-overlay" type="button" aria-label="Закрыть меню" onClick={() => setShowMenu(false)} />}
        <div className="workspace">
          <div className="sidebar-column">
          <aside className={`sidebar ${showMenu ? "sidebar--open" : ""}`}>
            <div className="sidebar-heading"><button className="sidebar-close" type="button" onClick={() => setShowMenu(false)} aria-label="Закрыть"><X size={18} /></button></div>
            <nav className="step-list" aria-label="Этапы создания">
              {[
                { number: 0, label: "Новый проект", Icon: Plus },
                { number: 1, label: "Обложка", Icon: BookOpen },
                { number: 2, label: "Правила", Icon: Sparkles },
              ].filter(({ number }) => number === 0 || completed.includes(number)).map(({ number, label, Icon }) => (
                <button key={label} type="button" onClick={() => goTo(number)} className={`step-link ${currentStep === number ? "is-current" : ""}`} aria-current={currentStep === number ? "step" : undefined}>
                  <span className="step-icon"><Icon size={17} /></span><span>{label}</span>{currentStep > number && <Check className="step-check" size={15} />}
                </button>
              ))}
              <div className="wish-step-list">
                {Array.from({ length: book.count }, (_, index) => completed.includes(index + 3) && (
                  <button key={index} type="button" onClick={() => goTo(3 + index)} className={`step-link wish-step-link ${currentStep === 3 + index ? "is-current" : ""}`} aria-current={currentStep === 3 + index ? "step" : undefined}>
                    <span className="step-icon step-number">{index + 1}</span><span className="step-name">{book.wishes[index]?.text?.trim() || `Желание ${index + 1}`}</span>{currentStep > 3 + index && <Check className="step-check" size={15} />}
                  </button>
                ))}
              </div>
              {ready && <button type="button" onClick={() => goTo(finalStep)} className={`step-link final-link ${currentStep === finalStep ? "is-current" : ""}`} aria-current={currentStep === finalStep ? "step" : undefined}>
                <span className="step-icon"><Printer size={17} /></span><span>Предпросмотр и печать</span>
              </button>}
            </nav>
            <button type="button" className="delete-project-button"
              onClick={() => deleteDialog.current?.showModal()}>
              <Trash2 size={17} aria-hidden="true" /> Удалить проект
            </button>
          </aside>
          </div>

          <div ref={editorScroll} className="editor-column">
          <main className="main-area">
            <div className="page-intro">
              <div><div className="eyebrow">СТУДИЯ ПЕЧАТНЫХ ПОДАРКОВ</div><h1>{sectionTitle}</h1><p>{currentStep === 0 ? "Укажите параметры проекта и оформление всей книжки." : currentStep === 1 ? "Настройте первую карточку — она задаст настроение всей книжке." : currentStep === 2 ? "Напишите правила, которые будут напечатаны на отдельной карточке." : isWishStep ? "Напишите желание и выберите оформление чека." : "Проверьте все карточки и отправьте книжку на печать."}</p></div>
              <div className="progress-ring" style={{ ["--progress" as string]: `${progress}%` }}><span>{progress}%</span></div>
            </div>

            <div className={`content-grid ${currentStep === finalStep ? "content-grid--final" : ""}`}>
              <section className="editor-panel">
                {currentStep === 0 && (
                  <div className="editor-inner">
                    <div className="panel-kicker"><span className="number-badge">01</span> НАЧАЛО</div>
                    <h2>Как назовём книжку?</h2>
                    <p className="panel-help">Название появится на обложке. Количество желаний определит число чеков.</p>
                    <label className="field"><span>Название проекта</span><input value={book.title} maxLength={48} onChange={(event) => update("title", event.target.value)} placeholder="Например, 13 желаний" autoComplete="off" /></label>
                    <label className="field"><span>Количество страниц с желаниями</span><div className="count-control"><button type="button" aria-label="Уменьшить количество" onClick={() => updateCount(book.count - 1)}>−</button><input type="number" min={1} max={30} value={book.count} onChange={(event) => updateCount(Number(event.target.value))} /><button type="button" aria-label="Увеличить количество" onClick={() => updateCount(book.count + 1)}>+</button></div><small>От 1 до 30 чеков. Обложка и правила добавятся отдельно.</small></label>
                    <label className="field"><span>Для кого подарок</span><input value={book.recipient} maxLength={32} onChange={(event) => update("recipient", event.target.value)} placeholder="Например, для Ромы" /></label>
                    <div className="date-grid"><label className="field"><span>Дата выдачи</span><input type="date" value={book.issued} onChange={(event) => update("issued", event.target.value)} /></label><label className="field"><span>Действует с</span><input type="date" value={book.validFrom} onChange={(event) => update("validFrom", event.target.value)} /></label><label className="field"><span>Действует до</span><input type="date" value={book.validUntil} onChange={(event) => update("validUntil", event.target.value)} /></label></div>
                    <div className="date-grid">
                      <label className="field">Шаблон
                        <select value={book.template ?? "classic"} onChange={(event) => update("template", event.target.value as Template)}>
                          <option value="classic">Праздничный</option><option value="frame">В рамке</option><option value="minimal">Минимализм</option><option value="ticket">Билет</option><option value="ribbon">Подарочная лента</option><option value="newyear">Новый год</option><option value="birthday">День рождения</option><option value="magic">Школа магии</option><option value="antique">Старинная книга</option>
                        </select>
                      </label>
                      <label className="field">Фоновый рисунок
                        <select value={book.pattern ?? "plain"} onChange={(event) => update("pattern", event.target.value as Pattern)}>
                          <option value="plain">Без рисунка</option><option value="confetti">Конфетти</option><option value="dots">Горошек</option><option value="waves">Волны</option><option value="snowflakes">Снежинки</option><option value="color-dots">Разноцветные точки</option><option value="stars">Звёзды</option><option value="hearts">Сердечки</option>
                        </select>
                      </label>
                      {(book.pattern ?? "plain") !== "plain" && (
                        <div className="field">
                          <label>Плотность · {book.patternDensity ?? 36}
                            <input type="range" min={8} max={100} value={book.patternDensity ?? 36}
                              onChange={(event) => update("patternDensity", Number(event.target.value))} />
                          </label>
                          <button type="button" className="secondary-button"
                            onClick={() => update("patternSeed", Math.floor(Math.random() * 4294967296))}>
                            Перемешать позиции
                          </button>
                        </div>
                      )}
                    </div>
                    <AppearanceEditor value={{ ...templateColors(book.template), ...book }} onChange={(patch) => setBook((previous) => ({ ...previous, ...patch }))} />
                    <label className="field">Формат бумаги
                      <select value={book.printFormat && Object.hasOwn(PRINT_FORMATS, book.printFormat) ? book.printFormat : "10x15"}
                        onChange={(event) => update("printFormat", event.target.value as PrintFormat)}>
                        {Object.entries(PRINT_FORMATS).map(([key, format]) => (
                          <option key={key} value={key}>{format.label}</option>
                        ))}
                      </select>
                    </label>
                    <div className="info-chip"><Sparkles size={17} /> В конце можно просмотреть всё и распечатать в выбранном формате.</div>
                  </div>
                )}

                {currentStep === 1 && (
                  <div className="editor-inner">
                    <div className="panel-kicker"><span className="number-badge">02</span> ОБЛОЖКА</div>
                    <h2>Первая страница</h2>
                    <p className="panel-help">Все изменения сразу видны на карточке справа.</p>
                    <label className="field"><span>Заголовок обложки</span><input value={book.coverTitle} maxLength={55} onChange={(event) => update("coverTitle", event.target.value)} placeholder="Чековая книжка желаний" /></label>
                  </div>
                )}

                {currentStep === 2 && (
                  <div className="editor-inner">
                    <div className="panel-kicker"><span className="number-badge">03</span> ПРАВИЛА</div>
                    <h2>Как пользоваться чеками</h2>
                    <p className="panel-help">Правила печатаются на отдельной карточке. Можно оставить от одного до пяти.</p>
                    <div className="rule-edit-list">{book.rules.map((rule, index) => <div className="rule-edit" key={index}><span>{index + 1}</span><textarea value={rule} maxLength={125} rows={2} aria-label={`Правило ${index + 1}`} onChange={(event) => updateRule(index, event.target.value)} /><button type="button" aria-label={`Удалить правило ${index + 1}`} disabled={book.rules.length === 1} onClick={() => update("rules", book.rules.filter((_, i) => i !== index))}><Trash2 size={16} /></button></div>)}</div>
                    {book.rules.length < 5 && <button className="text-button" type="button" onClick={() => update("rules", [...book.rules, ""])}><Plus size={17} /> Добавить правило</button>}
                  </div>
                )}

                {isWishStep && (
                  <div className="editor-inner">
                    <div className="panel-kicker"><span className="number-badge">{String(wishIndex + 1).padStart(2, "0")}</span> ЧЕК ИЗ {book.count}</div>
                    <h2>Что можно загадать?</h2>
                    <p className="panel-help">Текст повторится на отрывной части, чтобы даритель знал, какое желание исполнить.</p>
                    <label className="field"><span>Текст желания</span><textarea className="wish-textarea" rows={3} maxLength={100} value={book.wishes[wishIndex]?.text ?? ""} onChange={(event) => updateWish(wishIndex, { text: event.target.value })} placeholder="Например, поход в кино всей семьёй" /><small>{(book.wishes[wishIndex]?.text ?? "").length}/100 символов</small></label>
                    <div className="field">
                      <div className="icon-field-heading"><span>Иконка</span>
                        <WishIconPicker key={wishIndex} accent={wishAccent} onSelect={(image) => updateWish(wishIndex, { image, iconLayout: undefined })} />
                      </div>
                      <div className="art-picker">{ART_OPTIONS.map(({ key, name, Icon }) => <button key={key} type="button" className={`art-choice ${!book.wishes[wishIndex]?.image && (book.wishes[wishIndex]?.art ?? "sparkles") === key ? "is-active" : ""}`} onClick={() => updateWish(wishIndex, { art: key, image: undefined })} aria-pressed={!book.wishes[wishIndex]?.image && (book.wishes[wishIndex]?.art ?? "sparkles") === key}><Icon size={21} strokeWidth={1.7} color={wishAccent} /><span>{name}</span></button>)}</div></div>
                    <ImagePicker key={wishIndex} svgOnly label="Своя иконка (SVG)" image={book.wishes[wishIndex]?.image}
                      onChange={(image) => updateWish(wishIndex, { image, iconLayout: undefined })} />
                    <fieldset className="wish-backdrop" aria-label="Оформление картинки">
                      <label className="wish-backdrop-toggle"><input type="checkbox" checked={wishBackdrop.enabled}
                        onChange={event => updateBackdrop({ enabled: event.target.checked })} /> Фон картинки</label>
                      {wishBackdrop.enabled && <div className="wish-backdrop-fields">
                        <label className="field">Цвет фона картинки <input type="color" value={wishBackdrop.color}
                          onChange={event => updateBackdrop({ color: event.target.value })} /></label>
                        <label className="field">Прозрачность фона · {100 - wishBackdrop.opacity}%
                          <input type="range" min={0} max={100} value={100 - wishBackdrop.opacity}
                            onChange={event => updateBackdrop({ opacity: 100 - Number(event.target.value) })} />
                        </label>
                      </div>}
                    </fieldset>
                    {book.wishes[wishIndex]?.image && (
                      <div className="field">
                        <small>Перетащите иконку или потяните за её правый нижний угол.</small>
                        <button type="button" className="text-button"
                          onClick={() => updateWish(wishIndex, { iconLayout: undefined })}>
                          Сбросить размер и положение
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {currentStep === finalStep && (
                  <div className="editor-inner final-editor">
                    <div className="panel-kicker"><span className="number-badge"><Check size={16} /></span> ФИНАЛ</div>
                    <h2>Книжка готова!</h2>
                    <p className="panel-help">Обложка, правила и {book.count} {book.count === 1 ? "чек" : book.count < 5 ? "чека" : "чеков"} собраны в один набор.</p>
                    <div className="summary-grid"><div><strong>{book.count + 2}</strong><span>страниц всего</span></div><div><strong>{printFormat.label}</strong><span>формат бумаги</span></div></div>
                    <button type="button" className="print-button" aria-haspopup="dialog"
                      onClick={checkout}>
                      <Download size={20} /> <span>Скачать проект за {promo ? <><del>{price}</del> {(promo.amount_minor / 100).toFixed(2).replace(".", ",")}</> : price}&nbsp;<BynSymbol /></span>
                    </button>
                    <button type="button" className="text-button promo-link" onClick={() => {
                      setPromoCode(promo?.code ?? ""); setPromoError(""); promoDialog.current?.showModal();
                      reachMetrikaGoal("promocode");
                    }}>{promo ? "Промокод: " + promo.code : "Есть промокод?"}</button>
                  </div>
                )}

                {currentStep > 0 && currentStep < finalStep && (
                  <div className="editor-inner">
                    <AppearanceEditor value={{ ...templateColors(book.template), ...currentAppearance }} hasOverrides={hasAppearanceOverrides} onChange={(patch) => setBook((previous) => ({
                      ...previous,
                      pageAppearance: { ...previous.pageAppearance,
                        [appearanceKey]: { ...previous.pageAppearance?.[appearanceKey], ...patch } },
                    }))} onReset={() => setBook((previous) => {
                      const pageAppearance = { ...previous.pageAppearance };
                      delete pageAppearance[appearanceKey];
                      return { ...previous, pageAppearance };
                    })} />
                  </div>
                )}
                {validation && <p className="validation editor-validation" role="alert">{validation}</p>}
                {currentStep !== finalStep && (
                  <div className="editor-actions">
                    {currentStep > 0 && (
                      <button className="secondary-button" type="button" onClick={() => goTo(currentStep - 1)}>
                        <ArrowLeft size={18} /> Назад
                      </button>
                    )}
                    <button className="primary-button" type="button" onClick={moveNext}>
                      {currentStep === finalStep - 1 ? "Предпросмотр" : "Далее"} <ArrowRight size={18} />
                    </button>
                  </div>
                )}
              </section>

              <div className="preview-column">
                <section className="preview-panel">
                  <div className="preview-heading"><div><span className="preview-dot" /> Предпросмотр</div><span>{printFormat.label}</span></div>
                  {currentStep === finalStep ? (
                    <><div className="preview-carousel"><BookCard book={book} kind={previewItems[selectedPreview] ?? "cover"} wishIndex={Math.max(0, selectedPreview - 2)} /></div><div className="preview-selector"><span>Карточка {selectedPreview + 1} из {previewItems.length}</span><div><button type="button" onClick={() => setSelectedPreview(Math.max(0, selectedPreview - 1))} disabled={selectedPreview === 0} aria-label="Предыдущая карточка"><ArrowLeft size={17} /></button><button type="button" onClick={() => setSelectedPreview(Math.min(previewItems.length - 1, selectedPreview + 1))} disabled={selectedPreview === previewItems.length - 1} aria-label="Следующая карточка"><ArrowRight size={17} /></button></div></div><div className="page-strip">{previewItems.map((kind, index) => <button type="button" key={index} className={selectedPreview === index ? "is-active" : ""} onClick={() => setSelectedPreview(index)} title={index === 0 ? "Обложка" : index === 1 ? "Правила" : `Желание ${index - 1}`}>{index === 0 ? <BookOpen size={16} /> : index === 1 ? <Sparkles size={16} /> : index - 1}</button>)}</div></>
                  ) : (
                    <><div className="live-preview-card"><BookCard book={book} kind={currentStep === 2 ? "rules" : isWishStep ? "wish" : "cover"} wishIndex={wishIndex} onIconChange={isWishStep ? (iconLayout) => updateWish(wishIndex, { iconLayout }) : undefined} /></div><div className="preview-caption"><span className="caption-icon"><Sparkles size={16} /></span><span>{currentStep === 0 ? "Так будет выглядеть обложка. На следующем шаге её можно настроить." : currentStep === 1 ? "Обложка будет первой страницей в наборе." : currentStep === 2 ? "Правила идут сразу после обложки." : "Справа отрывная часть чека, слева место для дырокола."}</span></div></>
                  )}
                </section>
                <small className="watermark-note">* Водяной знак виден только в предпросмотре. Скачанный PDF будет без него.</small>
              </div>
            </div>
          </main>
          <SiteFooter />
          </div>
        </div>
      </div>

      <dialog ref={promoDialog} className="print-order-dialog promo-dialog" aria-labelledby="promo-title"
        onCancel={event => { if (promoBusy) event.preventDefault(); }}>
        <form onSubmit={async event => {
          event.preventDefault();
          if (promoBusy || !promoCode.trim()) return;
          setPromoBusy(true); setPromoError("");
          try {
            await saveProject();
            const quote = await api("/api/projects/" + projectId + "/promo", {
              method: "POST", body: JSON.stringify({ code: promoCode.trim() }),
            });
            setPromo(quote); setInvoice(null); promoDialog.current?.close();
            if (quote.download) window.location.reload();
          } catch (error) { setPromoError((error as Error).message); }
          finally { setPromoBusy(false); }
        }}>
          <div className="icon-field-heading"><h2 id="promo-title">Промокод</h2>
            <button type="button" className="text-button" aria-label="Закрыть" disabled={promoBusy}
              onClick={() => promoDialog.current?.close()}><X size={20} /></button></div>
          <label className="field">Введите промокод<input autoFocus maxLength={64} value={promoCode}
            disabled={promoBusy} onChange={e => setPromoCode(e.target.value.toUpperCase())} /></label>
          {promoError && <p className="validation" role="alert">{promoError}</p>}
          <button className="primary-button" disabled={promoBusy || !promoCode.trim()} aria-busy={promoBusy}>
            {promoBusy && <LoaderCircle className="payment-spinner" size={18} />}Применить</button>
        </form>
      </dialog>

      <dialog ref={printDialog} className={(invoice?.status === "paid" || invoice?.status === "free") ? "print-order-dialog download-dialog" : "print-order-dialog"}
        aria-labelledby="print-order-title">
        <div className="icon-field-heading">
          <h2 id="print-order-title">{(invoice?.status === "paid" || invoice?.status === "free") ? "Ваша книжка готова!" : promo?.amount_minor === 0 ? "Получение книжки" : "Оплата PDF"}</h2>
          <button type="button" className="text-button" aria-label="Закрыть"
            onClick={() => printDialog.current?.close()}><X size={20} /></button>
        </div>
        {invoice?.status === "pending" && <>
          {invoice.payment_url && <div className="payment-link">
            <a className="primary-button" href={invoice.payment_url} target="_blank" rel="noopener noreferrer">
              <span>Перейти к оплате · {invoice.amount.replace(".", ",")}&nbsp;<BynSymbol /></span> <ArrowRight size={18} aria-hidden="true" />
            </a>
            <p>Счёт откроется в новой вкладке. После оплаты вернитесь сюда и нажмите «Проверить оплату».</p>
          </div>}
          <div className={invoice.qr ? "payment-layout" : undefined}>
            {invoice.qr && <div className="payment-qr-block">
              <img className="payment-qr" src={invoice.qr} width={220} height={220} alt="QR-код для оплаты E-POS" />
              <p className="payment-qr-caption">Для оплаты с другого устройства отсканируйте QR-код в приложении банка</p>
            </div>}
            <section className="payment-manual" aria-label="Инструкция оплаты через ЕРИП">
              <h3>Для оплаты в ЕРИП:</h3>
              <ol className="payment-steps">
                <li><p>В ЕРИП выберите:<br /><strong>Сервис E-POS / E-POS — оплата товаров и услуг</strong></p>
                  <p>Или найдите по коду: <strong>4440631</strong></p></li>
                <li><p>Введите лицевой счёт:</p>
            {invoice.personal_account && <div className="payment-account">
              <strong>{invoice.personal_account}</strong>
              <button type="button" className="text-button payment-copy" aria-label={copiedAccount ? "Скопировано" : "Копировать лицевой счёт"} title={copiedAccount ? "Скопировано" : "Копировать лицевой счёт"} onClick={async () => {
                try {
                  await navigator.clipboard.writeText(invoice.personal_account!);
                  setCopiedAccount(true);
                } catch {
                  setPaymentNotice("Не удалось скопировать. Выделите лицевой счёт и скопируйте вручную.");
                }
              }}>{copiedAccount ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}</button>
            </div>}
                  <p>Нажмите «Продолжить».</p></li>
                <li><p>Проверьте сумму оплаты <strong>{invoice.amount.replace(".", ",")}&nbsp;<BynSymbol /></strong> и подтвердите платёж.</p></li>
              </ol>
              <p className="payment-manual-note">После оплаты нажмите «Проверить оплату», затем скачайте PDF.</p>
            </section>

          </div>
        </>}
        {(invoice?.status === "paid" || invoice?.status === "free") && downloadTicket}
        <div className="payment-actions" aria-busy={paymentBusy}>
          <div className="payment-action-buttons">
            {(invoice?.status === "paid" || invoice?.status === "free") && invoice.download ?
              <>
                {downloadAction}
              </> :
              invoice && ["cancelled", "expired"].includes(invoice.status) ?
                <button type="button" className="primary-button" disabled={paymentBusy} onClick={checkout}>
                  {paymentBusy && <LoaderCircle className="payment-spinner" size={18} aria-hidden="true" />}Получить новый счёт
                </button> :
                <button type="button" className="primary-button" disabled={paymentBusy || !invoice} onClick={checkPayment}>
                  {paymentBusy && <LoaderCircle className="payment-spinner" size={18} aria-hidden="true" />}Проверить оплату
                </button>}
          </div>
          {(invoice?.status !== "paid" && invoice?.status !== "free") && <>
          <div className="payment-messages">
            {paymentError && <p className="payment-message-error" role="alert">{paymentError}</p>}
            {paymentNotice && <p role="status">{paymentNotice}</p>}
            {invoice && !["pending", "paid"].includes(invoice.status) && <p role="status">{({
              cancelled: "Платёжный сервис отменил счёт. Для оплаты получите новый счёт.",
              expired: "Срок действия счёта истёк. Для оплаты получите новый счёт.",
              partial: "Счёт оплачен частично. Полная оплата ещё не подтверждена.",
              refunded: "По счёту зарегистрирован возврат. Скачивание недоступно.",
            } as Record<string, string>)[invoice.status] ?? "Статус счёта ещё не подтверждён. Повторите проверку позже."}</p>}
          </div>
          <span className="payment-provider-logo">
            <img src="/express-pay-logo.png" alt="Сервис «Экспресс Платежи»" width={100} />
          </span>
          </>}
        </div>
      </dialog>

      <dialog ref={deleteDialog} className="delete-project-dialog"
        aria-labelledby="delete-project-title" aria-describedby="delete-project-description">
        <h2 id="delete-project-title">Удалить проект?</h2>
        <p id="delete-project-description">Все настройки и карточки текущего проекта будут удалены. Восстановить их будет невозможно.</p>
        <div className="delete-project-actions">
          <button type="button" className="secondary-button" autoFocus
            onClick={() => deleteDialog.current?.close()}>Отмена</button>
          <button type="button" className="primary-button" onClick={deleteProject}>Удалить проект</button>
        </div>
      </dialog>

      <style>{`@page { size: ${paperSize}; margin: 0; }
        @media print { :root { --paper-width: ${printFormat.width}mm; --paper-height: ${printFormat.height}mm; } }`}</style>
      <div className="print-root ym-hide-content" data-print-ready={loaded ? "true" : "false"} aria-hidden="true">
        <div className="print-page"><BookCard book={book} kind="cover" /></div>
        <div className="print-page"><BookCard book={book} kind="rules" /></div>
        {Array.from({ length: book.count }, (_, index) => <div className="print-page" key={index}><BookCard book={book} kind="wish" wishIndex={index} /></div>)}
      </div>
    </>
  );
}
