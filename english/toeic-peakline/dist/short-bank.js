const shortQuestions = [
  {
    id: "short-time-1",
    focusType: "focus-time",
    mode: "L",
    part: 4,
    material: "The kiln demonstration was listed for eleven forty. The first batch of tiles needs another twenty minutes, so we'll begin the demonstration at noon. If you want to borrow an apron, the supply counter opens at eleven fifty.",
    prompt: "When will visitors see the kiln demonstration?",
    choices: ["11:40 a.m.","11:50 a.m.","12:00 p.m.","12:20 p.m."],
    right: 2,
    why: "原定 11:40 的示範延後二十分鐘，於中午開始。11:50 是圍裙借用時間。"
  },
  {
    id: "short-time-2",
    focusType: "focus-time",
    mode: "L",
    part: 4,
    material: "A note for the census team. Your evening phone shift still ends at eight. To reach residents before dinner, we're moving the start forward from six thirty to five forty-five. Please log in ten minutes before the shift.",
    prompt: "When does the revised phone shift begin?",
    choices: ["5:35 p.m.","5:45 p.m.","6:30 p.m.","8:00 p.m."],
    right: 1,
    why: "值班改為 5:45 開始。提前十分鐘登入是 5:35，八點是下班時間。"
  },
  {
    id: "short-time-3",
    focusType: "focus-time",
    mode: "L",
    part: 4,
    material: "This is a reminder for the seed exchange. The printed leaflet says seed swaps begin at ten. Because the labeling workshop now runs until ten twenty, swapping will begin a quarter of an hour after the workshop ends.",
    prompt: "When can visitors begin swapping seeds?",
    choices: ["10:00 a.m.","10:15 a.m.","10:20 a.m.","10:35 a.m."],
    right: 3,
    why: "工作坊 10:20 結束，交換活動再過十五分鐘才開始，即 10:35。"
  },
  {
    id: "short-reply-1",
    focusType: "focus-reply",
    mode: "L",
    part: 2,
    material: "Could you unlock the display cabinet for me?",
    prompt: "Choose the best response.",
    choices: ["The key is with our curator today.","The display was quite popular.","We ordered a taller cabinet."],
    right: 0,
    why: "鑰匙在館長手上，間接說明答話者目前無法開櫃。"
  },
  {
    id: "short-reply-2",
    focusType: "focus-reply",
    mode: "L",
    part: 2,
    material: "Will there be enough stools for the pottery class?",
    prompt: "Choose the best response.",
    choices: ["The pottery is drying overnight.","The class meets on Tuesdays.","We set out ten, and only six people signed up."],
    right: 2,
    why: "十個座位只有六人報名，用人數間接回答座位足夠。"
  },
  {
    id: "short-reply-3",
    focusType: "focus-reply",
    mode: "L",
    part: 2,
    material: "Can our team have lunch in the rooftop garden today?",
    prompt: "Choose the best response.",
    choices: ["The gardener grows herbs there.","We're waiting for the railing inspection.","She works on the top floor."],
    right: 1,
    why: "仍在等欄杆檢查，說明開放前的安全條件尚未滿足。"
  },
  {
    id: "short-word-1",
    focusType: "focus-word",
    mode: "R",
    part: 5,
    material: "",
    prompt: "The archive requires written _____ before staff may release an original photograph.",
    choices: ["authorize","authorized","authorization","authorizing"],
    right: 2,
    why: "written 在此修飾名詞，written authorization 表示書面授權。"
  },
  {
    id: "short-word-2",
    focusType: "focus-word",
    mode: "R",
    part: 5,
    material: "",
    prompt: "Please tighten the sample jar lids _____ to prevent leaks during transport.",
    choices: ["secure","securely","security","secured"],
    right: 1,
    why: "修飾動作 tighten 需用副詞 securely，表示把蓋子旋緊。"
  },
  {
    id: "short-word-3",
    focusType: "focus-word",
    mode: "R",
    part: 5,
    material: "",
    prompt: "The updated floor plan makes the emergency exits more _____ to first-time visitors.",
    choices: ["visibility","visibly","visualize","visible"],
    right: 3,
    why: "makes + 受詞 + 形容詞描述變化後的狀態。more visible 表示更容易看見。"
  },
  {
    id: "short-docs-1",
    focusType: "focus-docs",
    mode: "R",
    part: 7,
    material: "Instrument desk policy: After-hours returns go in locker 2. Instruments marked FRAGILE must be handed to an attendant instead. The desk reopens at 8 a.m.||Loan slip: Digital level, tag FRAGILE. The survey crew returns at 7 p.m., one hour after the desk closes.",
    prompt: "How should the crew return the digital level?",
    choices: ["Use locker 2 at 7 p.m.","Hand it to the attendant when the desk reopens.","Leave it beside the locked desk.","Remove its tag and use locker 2."],
    right: 1,
    why: "借用單標示 FRAGILE，依規定須交給服務人員。回程時已下班，要等服務台重開。"
  },
  {
    id: "short-docs-2",
    focusType: "focus-docs",
    mode: "R",
    part: 7,
    material: "Studio rate card: Captioning costs $8 per finished minute. Projects of at least 15 finished minutes qualify for a $20 credit.||Job confirmation: The raw interview is 22 minutes long. The approved final cut runs 12 minutes. Caption the final cut only.",
    prompt: "What should the studio charge for captioning?",
    choices: ["$76","$96","$156","$176"],
    right: 1,
    why: "依成片的 12 分鐘計費，未達 15 分鐘折抵門檻。12 × 8 = 96 美元。"
  },
  {
    id: "short-docs-3",
    focusType: "focus-docs",
    mode: "R",
    part: 7,
    material: "Market bulletin: Vendors selling chilled goods must use the north loading bay. All other vendors use the east bay. North bay deliveries require a booking.||Packing list for Cedar Lane: 18 jars of shelf-stable honey and six cases of yogurt. Keep yogurt refrigerated.",
    prompt: "What must Cedar Lane do before delivering the order?",
    choices: ["Reserve the east bay.","Deliver the honey on a different day.","Book a slot at the north bay.","Request permission to skip refrigeration."],
    right: 2,
    why: "清單含需冷藏的優格，依公告須使用北側卸貨區並事先預約。"
  }
];
const shortById = new Map(shortQuestions.map(q => [q.id, q]));
