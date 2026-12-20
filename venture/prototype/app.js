const BASE_ENTRIES = [
  { line: 1, customer: "Customer 01", amount: 250 },
  { line: 2, customer: "Customer 02", amount: 120 },
  { line: 3, customer: "Customer 03", amount: 400 },
  { line: 4, customer: "Customer 04", amount: null, flag: "amount" },
  { line: 5, customer: "Customer 05", amount: 350 },
  { line: 6, customer: "Customer 06", amount: 500 },
  { line: 7, customer: "Customer 07", amount: 75 },
  { line: 8, customer: null, amount: 220, flag: "customer" },
  { line: 9, customer: "Customer 09", amount: 300 },
  { line: 10, customer: "Customer 10", amount: 150 },
  { line: 11, customer: "Customer 11", amount: 90 },
  { line: 12, customer: "Customer 06", amount: 500, flag: "duplicate" },
  { line: 13, customer: "Customer 12", amount: 260 },
  { line: 14, customer: "Customer 13", amount: 95 }
];

const QUESTIONS = {
  4: {
    kicker: "Line 4 · amount unclear",
    title: "Customer 04",
    description:
      "The amount on line 4 is overwritten on the photo: it could be Rs 120 or Rs 180. Which amount should be recorded?",
    options: [
      { label: "Rs 120", value: { amount: 120 } },
      { label: "Rs 180", value: { amount: 180 } }
    ]
  },
  8: {
    kicker: "Line 8 · customer unclear",
    title: "Amount Rs 220",
    description:
      "An ink blot hides the last digit of the customer number on line 8. Who is this entry for?",
    options: [
      { label: "Customer 08", value: { customer: "Customer 08" } },
      { label: "Customer 09", value: { customer: "Customer 09" } }
    ]
  },
  12: {
    kicker: "Line 12 · possible duplicate",
    title: "Customer 06 · Rs 500",
    description:
      "Line 12 looks the same as line 6 (Customer 06, Rs 500, today). Is this a second entry or a duplicate?",
    options: [
      { label: "Keep as a separate entry", value: { include: true } },
      { label: "Remove duplicate", value: { include: false } }
    ]
  }
};

const state = {
  entries: [],
  resolutions: {},
  readingTimer: null
};

const els = {
  stages: {
    capture: document.getElementById("stage-capture"),
    reading: document.getElementById("stage-reading"),
    review: document.getElementById("stage-review"),
    done: document.getElementById("stage-done")
  },
  takePhoto: document.getElementById("take-photo"),
  questions: document.getElementById("questions"),
  clearList: document.getElementById("clear-list"),
  reviewProgress: document.getElementById("review-progress"),
  confirmBtn: document.getElementById("confirm-btn"),
  confirmHelper: document.getElementById("confirm-helper"),
  doneSummary: document.getElementById("done-summary"),
  startOver: document.getElementById("start-over"),
  zoomPhoto: document.getElementById("zoom-photo"),
  photoThumb: document.getElementById("photo-thumb"),
  photoDialog: document.getElementById("photo-dialog"),
  closeDialog: document.getElementById("close-dialog")
};

function makeEl(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function resetState() {
  window.clearTimeout(state.readingTimer);
  state.entries = BASE_ENTRIES.map((entry) => ({ ...entry }));
  state.resolutions = {};
}

function showStage(name) {
  Object.entries(els.stages).forEach(([key, section]) => {
    section.hidden = key !== name;
  });
  window.scrollTo(0, 0);
}

function resolvedEntry(entry) {
  const resolution = state.resolutions[entry.line];
  if (!resolution) return { ...entry };

  if (entry.flag === "amount") {
    return { ...entry, amount: resolution.amount };
  }
  if (entry.flag === "customer") {
    return { ...entry, customer: resolution.customer };
  }
  if (entry.flag === "duplicate") {
    return { ...entry, included: resolution.include };
  }
  return { ...entry };
}

function resolutionSummary(entry) {
  const resolution = state.resolutions[entry.line];
  if (entry.flag === "amount") {
    return `${entry.customer} · Rs ${resolution.amount}`;
  }
  if (entry.flag === "customer") {
    return `${resolution.customer} · Rs ${entry.amount}`;
  }
  if (entry.flag === "duplicate") {
    return resolution.include
      ? "Kept as a separate entry"
      : "Removed as a duplicate";
  }
  return "";
}

function renderClearEntries() {
  const fragment = document.createDocumentFragment();
  state.entries
    .filter((entry) => !entry.flag)
    .forEach((entry) => {
      const item = makeEl("li");
      item.append(
        makeEl("span", "", `${entry.customer} · Rs ${entry.amount}`),
        makeEl("span", "line-ref", `Line ${entry.line}`)
      );
      fragment.append(item);
    });
  els.clearList.replaceChildren(fragment);
}

function renderQuestions() {
  const fragment = document.createDocumentFragment();

  state.entries
    .filter((entry) => entry.flag)
    .forEach((entry) => {
      const config = QUESTIONS[entry.line];
      const resolution = state.resolutions[entry.line];
      const card = makeEl(
        "article",
        `question-card${resolution ? " resolved" : ""}`
      );
      card.dataset.line = String(entry.line);

      const top = makeEl("div", "q-top");
      const left = makeEl("div");

      if (resolution) {
        left.append(
          makeEl("p", "q-kicker", `Line ${entry.line} · checked`),
          makeEl("p", "q-resolved", resolutionSummary(entry))
        );
        const change = makeEl("button", "link-btn", "Change");
        change.type = "button";
        change.dataset.change = String(entry.line);
        change.setAttribute("aria-label", `Change answer for line ${entry.line}`);
        top.append(left, change);
        card.append(top);
      } else {
        left.append(
          makeEl("p", "q-kicker", config.kicker),
          makeEl("h3", "", config.title)
        );
        top.append(left, makeEl("span", "status-pill", "Needs check"));
        card.append(top, makeEl("p", "q-desc", config.description));

        const options = makeEl("div", "options");
        config.options.forEach((option, index) => {
          const button = makeEl("button", "option-btn", option.label);
          button.type = "button";
          button.dataset.line = String(entry.line);
          button.dataset.optionIndex = String(index);
          options.append(button);
        });
        card.append(options);
      }

      fragment.append(card);
    });

  els.questions.replaceChildren(fragment);
}

function renderReview() {
  renderClearEntries();
  renderQuestions();

  const remaining = state.entries.filter(
    (entry) => entry.flag && !state.resolutions[entry.line]
  ).length;

  if (remaining === 0) {
    els.reviewProgress.textContent = "All checks done";
    els.reviewProgress.classList.add("complete");
    els.confirmBtn.disabled = false;
    els.confirmHelper.textContent = "All checks done. Confirm today's entries.";
  } else {
    const noun = remaining === 1 ? "entry needs" : "entries need";
    els.reviewProgress.textContent = `${remaining} ${noun} your check`;
    els.reviewProgress.classList.remove("complete");
    els.confirmBtn.disabled = true;
    els.confirmHelper.textContent = `Answer the ${remaining} ${
      remaining === 1 ? "check" : "checks"
    } above to continue.`;
  }
}

function startReading() {
  resetState();
  showStage("reading");
  state.readingTimer = window.setTimeout(() => {
    showStage("review");
    renderReview();
  }, 700);
}

function openPhotoDialog() {
  if (typeof els.photoDialog.showModal === "function") {
    if (!els.photoDialog.open) els.photoDialog.showModal();
  } else {
    els.photoDialog.setAttribute("open", "");
  }
}

function closePhotoDialog() {
  if (typeof els.photoDialog.close === "function") {
    els.photoDialog.close();
  } else {
    els.photoDialog.removeAttribute("open");
  }
}

els.takePhoto.addEventListener("click", startReading);

els.questions.addEventListener("click", (event) => {
  const optionButton = event.target.closest(".option-btn");
  if (optionButton) {
    const line = Number(optionButton.dataset.line);
    const optionIndex = Number(optionButton.dataset.optionIndex);
    const config = QUESTIONS[line];
    const chosen = config && config.options[optionIndex];
    if (chosen) {
      state.resolutions[line] = { ...chosen.value };
      renderReview();
    }
    return;
  }

  const changeButton = event.target.closest("[data-change]");
  if (changeButton) {
    const line = Number(changeButton.dataset.change);
    delete state.resolutions[line];
    renderReview();
  }
});

els.confirmBtn.addEventListener("click", () => {
  const unresolved = state.entries.some(
    (entry) => entry.flag && !state.resolutions[entry.line]
  );
  if (unresolved) return;

  const finalEntries = state.entries.map(resolvedEntry);
  const kept = finalEntries.filter((entry) => entry.included !== false);
  const removed = finalEntries.length - kept.length;
  const entryWord = kept.length === 1 ? "entry" : "entries";

  els.doneSummary.textContent =
    removed > 0
      ? `${kept.length} ${entryWord} from today's page are checked and ready for month-end. ${removed} duplicate removed.`
      : `${kept.length} ${entryWord} from today's page are checked and ready for month-end.`;

  showStage("done");
});

els.startOver.addEventListener("click", () => {
  resetState();
  showStage("capture");
});

els.zoomPhoto.addEventListener("click", openPhotoDialog);
els.photoThumb.addEventListener("click", openPhotoDialog);
els.closeDialog.addEventListener("click", closePhotoDialog);
els.photoDialog.addEventListener("click", (event) => {
  if (event.target === els.photoDialog) closePhotoDialog();
});

resetState();
