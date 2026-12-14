"use strict";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function make(tag, className = "", content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content !== undefined) element.textContent = content;
  return element;
}

function icon(kind) {
  const element = make("span", "icon icon-" + kind);
  element.setAttribute("aria-hidden", "true");
  return element;
}

function action(label, className = "") {
  const button = make("button", className, label);
  button.type = "button";
  return button;
}

const modal = document.getElementById("system-dialog");
const modalTitle = document.getElementById("system-title");
const modalMessage = document.getElementById("system-message");
const modalSymbol = document.getElementById("system-symbol");
const modalActions = document.getElementById("system-actions");
let afterModalClose = null;

modal.addEventListener("close", () => {
  const onClose = afterModalClose;
  afterModalClose = null;
  if (onClose) onClose();
});

function showDialog({title, message, error = false, choices = [], onClose = null}) {
  modalTitle.textContent = title;
  modalMessage.textContent = message;
  modalSymbol.classList.toggle("is-error", error);
  modalSymbol.textContent = error ? "×" : "i";
  afterModalClose = onClose;
  const buttons = choices.map(choice => {
    const button = action(choice.label, choice.primary ? "primary-button" : "secondary-button");
    button.addEventListener("click", choice.run || (() => modal.close()));
    return button;
  });
  if (!buttons.length) {
    const ok = action("ОК", "primary-button");
    ok.addEventListener("click", () => modal.close());
    buttons.push(ok);
  }
  modalActions.replaceChildren(...buttons);
  if (!modal.open) modal.showModal();
  (buttons.find(button => button.classList.contains("secondary-button")) || buttons[0]).focus();
}

document.getElementById("open-first-file").addEventListener("click", () => showDialog({
  title: "Не удалось открыть файл",
  message: "Формат не поддерживается",
  error: true,
}));

const FILES = [
  "2021_08_12.m4a",
  "IMG_2045.MOV",
  "Scan_001.pdf",
  "Jim_и_карта_острова.jpg",
  "Новый документ (3).docx",
  "Согласие_Сильвер_НЕТ.pdf",
  "P1011513.jpeg",
  "доктор_Ливси_интервью_2.mp3",
  "Бен_Ганн_три_года_на_острове.wav",
  "Silver_бормотание_финал.m4a",
  "попугай_крик_фон.mp3",
  "карта_клад_финал_2_испр.jpg",
  "Смоллетт_капитан_отказ.txt",
  "черновик_согласия_v3_последний.docx",
  "0001.jpg",
  "0002.jpg",
  "Финальная_версия_ТОЧНО_ФИНАЛ.pdf",
  "аудио_без_названия_11.m4a",
  "Копия_интервью_Джим.m4a",
  "интервью_Джим_копия_2.m4a",
];

function initDiagnosis() {
  const panel = document.querySelector(".explorer");
  const scene = document.getElementById("sort-scene");
  const tray = document.getElementById("file-tray");
  const folders = Array.from(document.querySelectorAll(".folder-button"));
  const ending = document.getElementById("sort-result");
  const control = document.getElementById("sort-control");
  const finish = document.getElementById("sort-finish");
  const count = document.getElementById("sort-count");
  const notice = document.getElementById("sort-notice");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const openingFiles = 6;
  let phase = "ready";
  let selected = null;
  let dragged = null;
  let timer = null;
  let nextFile = 0;
  let ordered = 0;
  let elapsed = 0;
  let lastAction = 0;
  let lastTick = 0;
  let nextArrival = 1250;

  function addFile(animate = false) {
    const name = FILES[nextFile];
    nextFile += 1;
    const chip = document.createElement("button");
    const icon = document.createElement("span");
    icon.className = "icon icon-file";
    icon.setAttribute("aria-hidden", "true");
    chip.type = "button";
    chip.className = animate ? "file-chip arrived" : "file-chip";
    chip.draggable = true;
    chip.dataset.filename = name;
    chip.setAttribute("aria-pressed", "false");
    chip.append(icon, document.createTextNode(name));
    tray.append(chip);
  }

  function select(chip) {
    selected?.setAttribute("aria-pressed", "false");
    selected = chip;
    selected?.setAttribute("aria-pressed", "true");
    lastAction = elapsed;
  }

  function move(chip, folder, fromKeyboard = false) {
    if (!chip || !tray.contains(chip)) {
      notice.textContent = "Сначала выберите файл, затем выберите папку.";
      return;
    }
    const filename = chip.dataset.filename;
    const nextChip = chip.nextElementSibling || chip.previousElementSibling;
    select(null);
    chip.remove();
    ordered += 1;
    count.textContent = `Перемещено: ${ordered}`;
    notice.textContent = `Файл «${filename}» перемещён в папку «${folder.dataset.folder}».`;
    if (fromKeyboard) (nextChip || control).focus();
  }

  function start() {
    clearInterval(timer);
    phase = "running";
    control.textContent = "Пауза";
    lastTick = performance.now();
    timer = setInterval(tick, 150);
  }

  function pause() {
    clearInterval(timer);
    phase = "paused";
    control.textContent = "Продолжить";
  }

  function reset() {
    clearInterval(timer);
    selected = null;
    dragged = null;
    nextFile = 0;
    ordered = 0;
    elapsed = 0;
    lastAction = 0;
    nextArrival = 1250;
    tray.replaceChildren();
    for (let index = 0; index < openingFiles; index += 1) addFile();
    scene.classList.remove("is-ending");
    scene.inert = false;
    scene.hidden = false;
    ending.hidden = true;
    finish.disabled = false;
    finish.hidden = false;
    count.textContent = "Перемещено: 0";
    notice.textContent = "";
    phase = "ready";
    control.textContent = "Пауза";
  }

  function showResult(focus = false) {
    if (phase === "done" || phase === "ending") return;
    clearInterval(timer);
    phase = "ending";
    const hadFocus = focus || scene.contains(document.activeElement);
    const reveal = () => {
      scene.hidden = true;
      ending.hidden = false;
      finish.hidden = true;
      finish.disabled = false;
      phase = "done";
      control.textContent = "Повторить";
      if (hadFocus) ending.querySelector(".new-folder").focus({preventScroll: true});
      else notice.textContent = "Файлы собраны в «Новую папку (2)».";
    };
    if (motion.matches) {
      reveal();
    } else {
      scene.inert = true;
      scene.classList.add("is-ending");
      finish.disabled = true;
      setTimeout(reveal, 250);
    }
  }

  function tick() {
    const now = performance.now();
    const delta = Math.min(now - lastTick, 250);
    lastTick = now;
    if (document.hidden) return;
    elapsed += delta;
    if (elapsed >= nextArrival && nextFile < FILES.length) {
      addFile(true);
      nextArrival = elapsed + Math.max(450, 1290 - (nextFile - openingFiles) * 90);
    }
    if (elapsed - lastAction >= 9850 || elapsed > 27000 || tray.childElementCount > 16) showResult();
  }

  control.addEventListener("click", () => {
    if (phase === "done") {
      reset();
      start();
    } else if (phase === "running" || phase === "ready") {
      pause();
    } else if (phase === "paused") {
      start();
    }
  });
  finish.addEventListener("click", () => showResult(true));

  tray.addEventListener("click", event => {
    const chip = event.target.closest(".file-chip");
    if (!chip) return;
    select(chip === selected ? null : chip);
    if (selected) {
      notice.textContent = `Выбран файл «${selected.dataset.filename}». Выберите папку.`;
      if (event.detail === 0) folders[0].focus();
    } else {
      notice.textContent = "Выбор файла снят.";
    }
  });
  tray.addEventListener("dragstart", event => {
    dragged = event.target.closest(".file-chip");
    if (!dragged) return;
    select(dragged);
    event.dataTransfer.setData("text/plain", dragged.dataset.filename);
    event.dataTransfer.effectAllowed = "move";
  });
  tray.addEventListener("dragend", () => {
    dragged = null;
    folders.forEach(folder => folder.classList.remove("is-target"));
  });
  folders.forEach(folder => {
    folder.addEventListener("click", event => move(selected, folder, event.detail === 0));
    folder.addEventListener("dragover", event => {
      if (!dragged) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      folder.classList.add("is-target");
    });
    folder.addEventListener("dragleave", () => folder.classList.remove("is-target"));
    folder.addEventListener("drop", event => {
      if (!dragged) return;
      event.preventDefault();
      folder.classList.remove("is-target");
      move(dragged, folder);
      dragged = null;
    });
  });
  panel.addEventListener("keydown", event => {
    if (event.key === "Escape" && selected) {
      select(null);
      notice.textContent = "Выбор файла снят.";
    }
  });

  reset();
  if (motion.matches) {
    pause();
    return;
  }
  if (!("IntersectionObserver" in window)) {
    start();
    return;
  }
  const viewer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    if (phase === "ready") start();
    viewer.disconnect();
  }, {threshold: 0.3});
  viewer.observe(panel);
}


const sources = {
  audio: {
    folder: "Интервью",
    extensions: ["m4a", "m4a", "wav", "wav"],
    reason: "Файл содержит биометрические данные респондента. В этой учебной ситуации голос используется для идентификации.",
  },
  consent: {
    folder: "Согласия",
    extensions: ["pdf", "pdf", "pdf", "pdf"],
    reason: "Файл содержит персональные данные.",
  },
  text: {
    folder: "Расшифровки",
    extensions: ["txt", "txt", "txt", "txt"],
    reason: "Файл содержит персональные и конфиденциальные сведения.",
  },
  photo: {
    folder: "Сопроводительные материалы",
    extensions: ["jpg", "jpg", "jpg", "jpg"],
    reason: "Файл является объектом защиты авторских прав. Условия его публикации пока не подтверждены.",
  },
};

function initCatalog() {
  const folderCodes = ["Bristol_23_1", "Bristol_23_2", "Island_23_1", "Island_23_2"];
  const entry = document.getElementById("catalog-entry");
  const launch = document.getElementById("catalog-launch");
  const name = document.getElementById("catalog-folder-name");
  const rename = document.getElementById("catalog-rename");
  const launchAction = document.getElementById("catalog-folder-action");
  const body = document.getElementById("catalog-body");
  const root = document.getElementById("catalog-root");
  const contents = document.getElementById("catalog-contents");
  const context = document.getElementById("catalog-context");
  const back = document.getElementById("catalog-back");
  const toast = document.getElementById("catalog-toast");
  const conclusion = document.getElementById("deadend-line");
  let named = false;
  let toastTimer;

  function openRoot() {
    context.textContent = "Каталог экспедиции";
    entry.hidden = true;
    body.hidden = false;
    root.hidden = false;
    contents.hidden = true;
    back.hidden = true;
    root.querySelector("button").focus({preventScroll: true});
  }

  launch.addEventListener("click", () => {
    if (named) {
      openRoot();
      return;
    }
    if (!rename.hidden) return;
    launch.setAttribute("aria-busy", "true");
    launch.classList.add("is-renaming");
    rename.value = name.textContent;
    rename.hidden = false;
    rename.focus({preventScroll: true});
    rename.select();
    const updateTime = reducedMotion.matches ? 0 : 210;
    setTimeout(() => {
      rename.value = "Каталог экспедиции";
      setTimeout(() => {
        name.textContent = rename.value;
        launchAction.textContent = "Открыть папку";
        context.textContent = name.textContent;
        named = true;
        const keepFocus = document.activeElement === rename;
        rename.hidden = true;
        launch.removeAttribute("aria-busy");
        launch.classList.remove("is-renaming");
        if (keepFocus) launch.focus({preventScroll: true});
      }, updateTime);
    }, updateTime);
  });

  function showToast(message) {
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    toastTimer = setTimeout(() => { toast.hidden = true; }, 2000);
  }

  function confirmPublication(filename, reason) {
    showDialog({
      title: "Подтвердить публикацию",
      message: "Опубликовать «" + filename + "»?",
      choices: [
        {label: "Отмена"},
        {label: "Да", primary: true, run: () => showDialog({
          title: "Публикация запрещена",
          message: reason,
          error: true,
          onClose: () => { conclusion.hidden = false; },
        })},
      ],
    });
  }

  function buildFileList(group) {
    const list = make("ul", "catalog-file-list");
    folderCodes.forEach((code, index) => {
      const file = code + "." + group.extensions[index];
      const unavailable = index === 1 || index === 3;
      const item = make("li");
      const button = action("", "catalog-row");
      button.classList.toggle("is-unavailable", unavailable);
      button.append(icon("file"), make("strong", "", file));
      if (unavailable) button.append(make("span", "availability", "Недоступен"));
      button.addEventListener("click", () => {
        if (unavailable) {
          showToast(index === 3 ? "Потеряна связь с облаком" : "Удалённый пользователь заблокировал доступ к файлу");
        } else {
          confirmPublication(file, group.reason);
        }
      });
      item.append(button);
      list.append(item);
    });
    return list;
  }

  function buildTable() {
    const table = make("table", "catalog-table");
    table.setAttribute("aria-label", "Список интервью");
    const heading = table.createTHead().insertRow();
    ["Код интервью", "Локация", "Файл"].forEach(label => {
      const cell = make("th", "", label);
      cell.scope = "col";
      heading.append(cell);
    });
    const rows = table.createTBody();
    folderCodes.forEach((code, index) => {
      const row = rows.insertRow();
      const values = [code, index < 2 ? "Бристоль" : "Остров", index % 2 ? "Недоступен" : "На диске"];
      values.forEach(value => { row.insertCell().textContent = value; });
    });
    return table;
  }

  root.addEventListener("click", event => {
    const selected = event.target.closest("[data-catalog]");
    if (!selected) return;
    const key = selected.dataset.catalog;
    context.textContent = key === "table" ? "Список интервью" : sources[key].folder;
    contents.replaceChildren(key === "table" ? buildTable() : buildFileList(sources[key]));
    root.hidden = true;
    contents.hidden = false;
    back.hidden = false;
    (contents.querySelector("button") || back).focus({preventScroll: true});
  });
  back.addEventListener("click", openRoot);
}

function bindDrop(source, destination, place) {
  let dragged = null;
  function cleanTargets() {
    destination.querySelectorAll(".is-target").forEach(target => target.classList.remove("is-target"));
  }

  source.addEventListener("dragstart", event => {
    const tile = event.target.closest("[data-drag-key]");
    if (!tile || tile.disabled || !event.dataTransfer) return;
    dragged = tile.dataset.dragKey;
    event.dataTransfer.setData("text/plain", dragged);
    event.dataTransfer.effectAllowed = "move";
  });
  source.addEventListener("dragend", () => {
    dragged = null;
    cleanTargets();
  });
  destination.addEventListener("dragover", event => {
    const target = event.target.closest("[data-drop-target]");
    if (!target || target.disabled || !dragged) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    cleanTargets();
    target.classList.add("is-target");
  });
  destination.addEventListener("dragleave", event => {
    const target = event.target.closest("[data-drop-target]");
    if (target && !target.contains(event.relatedTarget)) target.classList.remove("is-target");
  });
  destination.addEventListener("drop", event => {
    const target = event.target.closest("[data-drop-target]");
    if (!target || target.disabled || !dragged) return;
    event.preventDefault();
    place(dragged, target);
    dragged = null;
    cleanTargets();
  });
}

function rejectPosition(target) {
  target.classList.remove("is-rejected");
  window.requestAnimationFrame(() => target.classList.add("is-rejected"));
}

const steps = [
  {name: "Транскрибация", icon: "Аа", description: "Аудио становится текстом, с которым можно работать.", detail: "Whisper делает черновик расшифровки локально, без выгрузки записи в облако."},
  {name: "Диаризация", icon: "А/Б", description: "Видно, где говорит интервьюер, а где — информант.", detail: "Реплики разделяют по голосам. В пилоте WhisperX путал роли и склеивал реплики, поэтому границы проверяли на слух."},
  {name: "Forced alignment", icon: "0:34", description: "Каждое слово привязано к своему месту в записи.", detail: "Выравнивание привязывает текст к таймкодам. По ним можно вернуться к фрагменту аудио и сверить распознавание."},
  {name: "NER", icon: "[ ]", description: "Имена, места и даты извлекаются из текста.", detail: "Natasha помогает найти имена и топонимы. Даты и раскрывающие сочетания фактов проверяют отдельно."},
  {name: "Анонимизация", icon: "", description: "Чувствительные фрагменты закрыты в тексте и в голосе.", detail: "Имена заменяют плейсхолдерами. В аудио маскируют нужные интервалы и проверяют, можно ли узнать человека по голосу или контексту."},
];

function stepIcon(step) {
  const mark = make("span", step.icon ? "step-icon" : "step-icon lock-step", step.icon);
  mark.setAttribute("aria-hidden", "true");
  return mark;
}

function shuffledSteps() {
  const order = steps.map((_, index) => index);
  for (let index = order.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [order[index], order[other]] = [order[other], order[index]];
  }
  if (order.every((position, index) => position === index)) [order[0], order[1]] = [order[1], order[0]];
  return order;
}

function initPipeline() {
  const work = document.getElementById("pipeline-work");
  const pool = document.getElementById("pipeline-pool");
  const targetList = document.getElementById("pipeline-slots");
  const positions = Array.from(targetList.querySelectorAll("button"));
  const scheme = document.getElementById("pipeline-scheme");
  const reset = document.getElementById("pipeline-reset");
  const status = document.getElementById("pipeline-status");
  const conclusion = document.getElementById("pipeline-line");
  let selected = null;
  let placed = new Set();

  function select(index) {
    selected = index;
    pool.querySelectorAll("[data-drag-key]").forEach(card => {
      card.setAttribute("aria-pressed", String(card.dataset.dragKey === selected));
    });
  }

  function renderScheme() {
    const cards = steps.map(step => {
      const item = make("li");
      const details = make("details");
      const summary = make("summary");
      summary.append(stepIcon(step), make("strong", "", step.name));
      details.append(summary, make("p", "", step.detail));
      item.append(details);
      return item;
    });
    scheme.replaceChildren(...cards);
    work.hidden = true;
    scheme.hidden = false;
    conclusion.hidden = false;
  }

  function place(key, target, fromKeyboard = false) {
    const index = Number(key);
    if (placed.has(index)) return;
    if (index !== Number(target.dataset.dropTarget)) {
      rejectPosition(target);
      status.textContent = "«" + steps[index].name + "» здесь не подходит. Попробуйте другое место.";
      return;
    }
    placed.add(index);
    pool.querySelector('[data-drag-key="' + key + '"]').remove();
    target.textContent = steps[index].name;
    target.setAttribute("aria-label", "Позиция " + (index + 1) + ": " + steps[index].name);
    target.disabled = true;
    select(null);
    reset.hidden = false;
    status.textContent = "Собрано: " + placed.size + " из " + steps.length;
    if (placed.size === steps.length) {
      renderScheme();
      status.textContent = "Схема собрана. Теперь можно раскрыть подробности каждого шага.";
      if (fromKeyboard) scheme.querySelector("summary").focus({preventScroll: true});
    } else if (fromKeyboard) {
      pool.querySelector("button")?.focus({preventScroll: true});
    }
  }

  function startOver() {
    placed = new Set();
    select(null);
    status.textContent = "Собрано: 0 из " + steps.length;
    scheme.hidden = true;
    conclusion.hidden = true;
    work.hidden = false;
    reset.hidden = true;
    positions.forEach((position, index) => {
      position.dataset.dropTarget = String(index);
      position.textContent = String(index + 1).padStart(2, "0");
      position.setAttribute("aria-label", "Позиция " + (index + 1));
      position.classList.remove("is-rejected");
      position.disabled = false;
    });
    const tiles = shuffledSteps().map(index => {
      const step = steps[index];
      const tile = action("", "step-chip");
      if (!step.icon) tile.classList.add("is-mask-step");
      tile.draggable = true;
      tile.dataset.dragKey = String(index);
      tile.setAttribute("aria-pressed", "false");
      tile.append(stepIcon(step), make("strong", "", step.name), make("span", "step-description", step.description));
      return tile;
    });
    pool.replaceChildren(...tiles);
  }

  pool.addEventListener("click", event => {
    const tile = event.target.closest("[data-drag-key]");
    if (!tile) return;
    const key = tile.dataset.dragKey;
    select(selected === key ? null : key);
    status.textContent = selected === null ? "Выбор снят." : "Выбран шаг «" + steps[Number(key)].name + "». Укажите позицию.";
    if (selected !== null && event.detail === 0) positions.find(position => !position.disabled)?.focus();
  });
  targetList.addEventListener("click", event => {
    const target = event.target.closest("[data-drop-target]");
    if (!target || target.disabled) return;
    if (selected === null) {
      status.textContent = "Сначала выберите шаг, а затем его позицию.";
      return;
    }
    place(selected, target, event.detail === 0);
  });
  bindDrop(pool, targetList, place);
  reset.addEventListener("click", () => {
    startOver();
    pool.querySelector("button")?.focus({preventScroll: true});
  });
  startOver();
}

const characters = {
  jim: {
    name: "Джим Хокинс", role: "12 лет, юнга", slug: "Jim_1", place: "Бристоль", collector: "доктор Ливси", consent: true,
    transcript: "[Джим Хокинс] — Я видел, как он… Я не хотел, но он заставил. [Джон Сильвер] сказал: «Молчи, юнга, и получишь свою долю». Я молчал. Но теперь я здесь.",
    portraitLabel: "Учебный портрет Джима на фоне корабля",
    scene: "M5 53l12 6h29l8-6M29 19v34M30 22l16 20H30M15 44l12-16v16",
    hair: "M53 28q4-13 15-13 10 0 15 11l-2 2-6-4-7 3-10-2-3 6",
    extra: "M56 59l11 6 13-6m-15 6v10",
  },
  livesey: {
    name: "Доктор Ливси", role: "45 лет, врач и судья", slug: "Livesey_1", place: "Бристоль", collector: "Джим Хокинс", consent: true,
    transcript: "[Доктор Ливси] — Я, как врач, могу сказать: [Джим Хокинс] здоров, но напуган. А как судья — добавлю: [Джон Сильвер] должен быть повешен. Но сначала — архив.",
    portraitLabel: "Учебный портрет доктора Ливси с трубкой",
    scene: "M9 49h32M14 49V31h24v18M27 33v12m-5-7h10",
    hair: "M53 30q-5-19 15-19 18 2 17 20l-5-4-8-4-8 2-6 2-4 9",
    extra: "M69 45q13 5 19 0l1-4h6v5q-2 7-10 5m-28 9 10 6 11-6",
  },
  silver: {
    name: "Джон Сильвер", role: "50 лет, кок и пират", slug: "Silver_1", place: "Остров", collector: "Бен Ганн", consent: false,
    transcript: "[Джон Сильвер] — Я не пират, я моряк. А что до [Джим Хокинс] — так он сам пришёл. И [доктор Ливси] пусть не судит. Я человек простой: сказал — сделал.",
    portraitLabel: "Учебный портрет Джона Сильвера с попугаем",
    scene: "M95 53l8-20q-6-3-7-8 0-5 5-7 6-1 7 6l4 4-5 1q-1 10-6 12l-2 12",
    hair: "M50 29l5-12 9 1 4-6 8 6 6-1 4 13-18-4-18 3m4 10 6 9 8 7 9-7 5-9",
    extra: "M49 61l7 9 11-6 11 6 8-9",
  },
  gunn: {
    name: "Бен Ганн", role: "40 лет, бывший пират", slug: "Gunn_1", place: "Остров", collector: "Джим Хокинс", consent: true,
    transcript: "[Бен Ганн] — Я три года на острове. [Джон Сильвер] меня бросил. А [Джим Хокинс] — хороший мальчик. Я ему показал, где клад. Только не говорите [доктор Ливси] — он строгий.",
    portraitLabel: "Учебный портрет Бена Ганна на острове",
    scene: "M3 57l11-6 9 3 12-10 15 10m53-7h18m-14-6 6-4 6 4",
    hair: "M52 35l-1-12 8-2 2-9 5 5 8-5 4 8 8 1-3 12m-28 7 4 9 7 6 9-3 6-12",
    extra: "M44 76l9-13 9 5 5-6 6 6 9-6 9 14",
  },
};

const materialTypes = {
  audio: {filename: "m4a", label: "Аудио"},
  text: {filename: "txt", label: "Транскрипт"},
  consent: {filename: "pdf", label: "Метаданные"},
  photo: {filename: "jpg", label: "Сопроводительные материалы"},
};

function drawPortrait(person) {
  const namespace = "http://www.w3.org/2000/svg";
  function shape(tag, attributes) {
    const node = document.createElementNS(namespace, tag);
    Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, value));
    return node;
  }
  const image = shape("svg", {viewBox: "0 0 124 76", role: "img", "aria-label": person.portraitLabel, class: "portrait"});
  image.append(
    shape("rect", {width: 124, height: 76, fill: "#eaf1fa"}),
    shape("path", {d: person.scene, stroke: "#708eb9", "stroke-width": 1.15, fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round"}),
    shape("path", {d: "M37 76q2-16 21-20l18 1q21 4 23 19", fill: "#bfd0e9", stroke: "#526e96", "stroke-width": 1.1}),
    shape("ellipse", {cx: 68, cy: 33, rx: 14, ry: 18, fill: "#f8fbff", stroke: "#526e96", "stroke-width": 1.1}),
    shape("path", {d: person.hair, fill: "none", stroke: "#4b6892", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round"}),
    shape("path", {d: "M61 34h1m11 0h1m-8 9q2 1 4 0" , fill: "none", stroke: "#4b6892", "stroke-width": 1.2, "stroke-linecap": "round"}),
    shape("path", {d: person.extra, fill: "none", stroke: "#4b6892", "stroke-width": 1.3, "stroke-linecap": "round", "stroke-linejoin": "round"})
  );
  return image;
}

function buildWaveform() {
  const player = make("div", "silent-player");
  player.setAttribute("role", "img");
  player.setAttribute("aria-label", "Учебное превью звуковой дорожки без воспроизведения");
  const waveform = make("span", "silent-bars");
  const samples = [23, 42, 69, 37, 83, 61, 30, 21, 64, 83, 100, 54, 37, 55, 27, 21, 42, 75, 58, 89, 39, 54, 28, 19, 62, 39];
  samples.forEach(value => {
    const bar = make("i");
    bar.style.setProperty("--bar", value);
    waveform.append(bar);
  });
  player.append(make("span", "silent-play"), waveform, make("small", "", "Макет дорожки"));
  return player;
}

function initCard() {
  const choices = document.getElementById("character-tabs");
  const personaName = document.getElementById("character-name");
  const personaRole = document.getElementById("character-role");
  const shelf = document.getElementById("character-files");
  const form = document.getElementById("interview-fields");
  const saved = document.getElementById("saved-card");
  const summary = document.getElementById("saved-summary");
  const accessLabel = document.getElementById("saved-access");
  const control = document.getElementById("mask-control");
  const mask = document.getElementById("card-mask");
  const slots = Array.from(form.querySelectorAll("[data-slot]"));
  const status = document.getElementById("card-status");
  const conclusion = document.getElementById("card-line");
  const sessions = Object.fromEntries(Object.keys(characters).map(key => [key, {
    files: new Set(), maskShown: false, masked: false, expanded: true, saved: false,
  }]));
  let personId = "jim";
  let selected = null;
  let saveTimer;

  function state() { return sessions[personId]; }
  function person() { return characters[personId]; }

  function fileName(kind) {
    const stem = state().masked ? "Treasure_Island_23_1" : person().slug;
    return stem + "." + materialTypes[kind].filename;
  }

  function accessText() {
    return person().consent ? "Authorized · учебный режим" : "Museum Only · публикация закрыта";
  }

  function chooseFile(key) {
    selected = key;
    shelf.querySelectorAll("[data-drag-key]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.dragKey === key));
    });
  }

  function renderFiles() {
    const buttons = Object.entries(materialTypes).map(([kind]) => {
      const file = action("", "file-select");
      const added = state().files.has(kind);
      file.append(icon("file"), make("span", "", fileName(kind)));
      file.dataset.dragKey = kind;
      file.draggable = !added;
      file.disabled = added;
      file.title = person().name + ", " + person().role;
      if (added) file.setAttribute("aria-label", fileName(kind) + ", прикреплён");
      file.setAttribute("aria-pressed", String(selected === kind));
      return file;
    });
    shelf.replaceChildren(...buttons);
  }

  function renderSlot(kind) {
    const holder = document.createDocumentFragment();
    holder.append(make("p", "attached-file", fileName(kind)));
    const masked = state().masked;
    if (kind === "audio") {
      holder.append(buildWaveform(), masked ? make("span", "verified-badge", "Голос маскирован") : action("Биометрия не закрыта", "badge-action"));
    }
    if (kind === "text") {
      const transcript = make("p", "transcript-line");
      person().transcript.split(/(\[[^\]]+\])/).forEach(part => {
        if (part.startsWith("[")) {
          transcript.append(masked ? make("span", "masked-name", "[ИМЯ]") : make("mark", "", part));
        } else {
          transcript.append(document.createTextNode(part));
        }
      });
      holder.append(transcript);
      if (!masked) holder.append(action("Имя не скрыто", "badge-action"));
    }
    if (kind === "consent") {
      const facts = make("dl", "slot-metadata");
      const rows = [
        ["Экспедиция", "Остров сокровищ"],
        ["Дата", "1750"],
        ["Место", person().place],
        ["Информант", masked ? "[ИМЯ]" : person().name],
        ["Собиратель", masked ? "[ИМЯ]" : person().collector],
      ];
      rows.forEach(([term, value]) => facts.append(make("dt", "", term), make("dd", "", value)));
      holder.append(facts);
      if (person().consent) holder.append(make("span", "verified-badge", "Согласие: есть"));
      else if (masked) holder.append(make("span", "verified-badge waiting-badge", "Согласие: запрошено"));
      else holder.append(action("Согласие: отсутствует", "badge-action"));
    }
    if (kind === "photo") {
      holder.append(drawPortrait(person()), masked ? make("span", "verified-badge", "Права проверены") : action("Авторское право не определено", "badge-action"));
    }
    return holder;
  }

  function complete(current) { return current.files.size === slots.length && current.masked; }

  function render(message = "") {
    const current = state();
    const finished = complete(current);
    personaName.textContent = person().name;
    personaRole.textContent = person().role;
    renderFiles();
    slots.forEach(slot => {
      const kind = slot.dataset.slot;
      const filled = current.files.has(kind);
      const button = slot.querySelector("[data-card-target]");
      const preview = slot.querySelector("[data-card-preview]");
      slot.dataset.dropTarget = kind;
      slot.classList.toggle("is-filled", filled);
      button.disabled = filled;
      button.querySelector("small").hidden = filled;
      preview.hidden = !filled;
      if (filled) preview.replaceChildren(renderSlot(kind));
      else preview.replaceChildren();
    });
    mask.checked = current.masked;
    control.hidden = !current.maskShown;
    summary.hidden = !finished;
    accessLabel.textContent = accessText();
    conclusion.hidden = !finished || !current.saved;
    if (!finished) current.expanded = true;
    saved.open = current.expanded;
    status.textContent = message || (finished ? accessText() : "Прикреплено: " + current.files.size + " из " + slots.length);
  }

  function finishLater() {
    const current = state();
    const currentPerson = personId;
    if (!complete(current) || current.saved) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (personId !== currentPerson || !complete(current)) return;
      current.saved = true;
      current.expanded = false;
      const focusInForm = form.contains(document.activeElement);
      saved.open = false;
      conclusion.hidden = false;
      status.textContent = accessText();
      if (focusInForm) summary.focus({preventScroll: true});
    }, reducedMotion.matches ? 0 : 710);
  }

  function place(kind, target, fromKeyboard = false) {
    if (state().files.has(kind)) return;
    if (target.dataset.dropTarget !== kind) {
      rejectPosition(target);
      status.textContent = "Для «" + fileName(kind) + "» выберите слот «" + materialTypes[kind].label + "».";
      return;
    }
    state().files.add(kind);
    selected = null;
    render();
    finishLater();
    if (fromKeyboard) {
      (shelf.querySelector("button:not(:disabled)") || target.querySelector(".badge-action") || mask).focus({preventScroll: true});
    }
  }

  choices.addEventListener("click", event => {
    const choice = event.target.closest("[data-character]");
    if (!choice || choice.dataset.character === personId) return;
    clearTimeout(saveTimer);
    if (complete(state())) state().saved = true;
    personId = choice.dataset.character;
    selected = null;
    choices.querySelectorAll("[data-character]").forEach(button => {
      button.setAttribute("aria-pressed", String(button === choice));
    });
    render();
  });
  shelf.addEventListener("click", event => {
    const file = event.target.closest("[data-drag-key]");
    if (!file || file.disabled) return;
    const kind = file.dataset.dragKey;
    chooseFile(selected === kind ? null : kind);
    status.textContent = selected ? "Выбран файл «" + fileName(selected) + "». Выберите слот." : "Выбор снят.";
    if (selected && event.detail === 0) form.querySelector("[data-card-target]:not(:disabled)")?.focus();
  });
  form.addEventListener("click", event => {
    if (event.target.closest(".badge-action")) {
      state().maskShown = true;
      control.hidden = false;
      mask.focus({preventScroll: true});
      return;
    }
    const target = event.target.closest("[data-card-target]");
    if (!target || target.disabled) return;
    if (!selected) {
      status.textContent = "Сначала выберите файл, затем слот.";
      return;
    }
    place(selected, target.closest("[data-drop-target]"), event.detail === 0);
  });
  saved.addEventListener("toggle", () => { state().expanded = saved.open; });
  mask.addEventListener("change", () => {
    clearTimeout(saveTimer);
    state().masked = mask.checked;
    state().saved = false;
    state().expanded = true;
    render(mask.checked ? "Применена учебная анонимизация. Согласие и права учитываются отдельно." : "");
    finishLater();
  });
  bindDrop(shelf, form, place);
  render();
}

const documentPreviews = {
  metadata: "Поля для описания интервью: кто, где, когда и кем записано.",
  guide: "Как связать файлы, проверить доступ и подготовить интервью к выгрузке.",
  access: "Public / Authorized / Restricted / Museum Only — что можно открыть, кому и при каких условиях.",
  consent: "Три варианта: на интервью, цифровое хранение и публикацию. С полями для подписи и даты.",
  commitment: "Условия выдачи: как цитировать материалы, беречь данные и не передавать выданные копии третьим лицам.",
};

function initDocuments() {
  const list = document.getElementById("document-list");
  const preview = document.getElementById("document-preview");
  list.addEventListener("click", event => {
    const chosen = event.target.closest("[data-document]");
    if (!chosen) return;
    list.querySelectorAll("[data-document]").forEach(button => {
      button.setAttribute("aria-pressed", String(button === chosen));
    });
    preview.textContent = documentPreviews[chosen.dataset.document];
    preview.hidden = false;
  });
}

const clues = [
  ["карта_острова.jpg", "На карте крестик. Под крестиком — не золото. Под крестиком — Шаблон_метаданных.xlsx"],
  ["попугай_крик.mp3", "Попугай кричит: «Пиастры! Пиастры!» Но пиастры — это не золото. Это Регламент_доступа.pdf"],
  ["Согласие_Сильвер_НЕТ.pdf", "Сильвер не подписал. А без подписи — Формы_согласий.docx"],
];

function initChest() {
  const form = document.getElementById("chest-code");
  const entry = Array.from(form.querySelectorAll("input"));
  const row = form.querySelector(".code-row");
  const message = document.getElementById("code-message");
  const prize = document.getElementById("chest-prize");
  const stateLabel = document.getElementById("chest-state");
  const art = document.getElementById("chest-illustration");
  const heading = document.getElementById("chest-title");
  const correct = ["XLSX", "PDF", "DOCX"];
  let warning;

  document.querySelectorAll("[data-clue]").forEach(button => button.addEventListener("click", () => {
    const [title, clue] = clues[Number(button.dataset.clue)];
    button.classList.add("is-read");
    showDialog({title, message: clue});
  }));

  entry[0].addEventListener("paste", event => {
    const parts = event.clipboardData?.getData("text").trim().split(/\s*[-–—]\s*/);
    if (!parts || parts.length !== entry.length) return;
    event.preventDefault();
    entry.forEach((field, index) => { field.value = parts[index]; });
    entry.at(-1).focus();
  });

  form.addEventListener("input", () => {
    message.textContent = "";
    entry.forEach(field => field.removeAttribute("aria-invalid"));
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    clearTimeout(warning);
    const first = entry[0].value.trim().split(/\s*[-–—]\s*/);
    const parts = first.length === entry.length ? first : entry.map(field => field.value.trim());
    const opened = correct.every((part, index) => part === parts[index].toUpperCase());
    row.classList.toggle("is-invalid", !opened);
    if (!opened) {
      message.textContent = "Код не подошёл. Сверьте расширения файлов из трёх подсказок.";
      entry.forEach(field => field.setAttribute("aria-invalid", "true"));
      warning = setTimeout(() => row.classList.remove("is-invalid"), 500);
      return;
    }
    art.classList.add("is-open");
    stateLabel.textContent = "Открыто";
    heading.textContent = "Сундук открыт";
    form.hidden = true;
    prize.hidden = false;
    document.getElementById("silver-note-text").focus({preventScroll: true});
  });
}

function readPublicUrl(value, permitted) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return permitted.includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

function initProjectLinks() {
  let repository = readPublicUrl(document.body.dataset.repositoryUrl, ["https:"]);
  const owner = location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i)?.[1];
  if (!repository && owner) {
    const segment = location.pathname.split("/").filter(Boolean)[0];
    const repoName = segment && /^[a-z0-9_.-]+$/i.test(segment) && !segment.endsWith(".html") ? segment : owner + ".github.io";
    repository = new URL("https://github.com/" + owner + "/" + repoName);
  }
  if (repository) {
    const link = document.getElementById("repository-link");
    link.href = repository.href;
    link.hidden = false;
    document.getElementById("repository-pending").hidden = true;
  }
  const feedback = readPublicUrl(document.body.dataset.contactUrl, ["mailto:", "https:"]);
  const contact = document.getElementById("project-contact");
  if (feedback) {
    contact.href = feedback.href;
    contact.hidden = false;
  } else if (repository?.hostname === "github.com") {
    contact.href = repository.href.replace(/\/$/, "") + "/issues";
    contact.hidden = false;
  }
}

document.documentElement.classList.remove("no-js");
initDiagnosis();
initCatalog();
initPipeline();
initCard();
initDocuments();
initChest();
initProjectLinks();
