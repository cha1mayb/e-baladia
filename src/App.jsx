import { useState, useEffect } from "react";
import { Search, ChevronLeft, Clock, FileText, Star, MapPin, LogIn, LogOut } from "lucide-react";
import { FirebaseAuthentication } from "@capacitor-firebase/authentication";
import { db } from "./firebase";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  doc,
  setDoc,
  getDoc,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";

function AddAnnouncementForm({ municipality, onDone }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [deadline, setDeadline] = useState("");
  const [type, setType] = useState("إعلان");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    if (!title || !body) return;
    setSaving(true);
    try {
      await addDoc(collection(db, "announcements"), {
        title,
        body,
        deadline,
        type,
        municipality,
        createdAt: serverTimestamp(),
      });
      onDone();
    } catch (e) {
      console.error("Add announcement error:", e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl p-4 mb-4" style={{ background: "#F1ECE1", border: "1px solid #E2DCCC" }}>
      <h3 className="font-bold text-sm mb-3" style={{ color: "#16302A" }}>
        إضافة تنبيه جديد لـ{municipality}
      </h3>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="العنوان (مثلا: قفة رمضان 2026)"
        className="w-full rounded-xl px-4 py-2.5 mb-2 text-sm outline-none"
        style={{ background: "#FBF8F2", color: "#16302A", border: "1px solid #E2DCCC" }}
      />
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="التفاصيل"
        className="w-full rounded-xl px-4 py-2.5 mb-2 text-sm outline-none"
        style={{ background: "#FBF8F2", color: "#16302A", border: "1px solid #E2DCCC" }}
      />
      <input
        value={deadline}
        onChange={(e) => setDeadline(e.target.value)}
        placeholder="آخر أجل (مثلا: 15 فيفري 2026)"
        className="w-full rounded-xl px-4 py-2.5 mb-2 text-sm outline-none"
        style={{ background: "#FBF8F2", color: "#16302A", border: "1px solid #E2DCCC" }}
      />
      <input
        value={type}
        onChange={(e) => setType(e.target.value)}
        placeholder="النوع (قفة / منحة / وثيقة...)"
        className="w-full rounded-xl px-4 py-2.5 mb-3 text-sm outline-none"
        style={{ background: "#FBF8F2", color: "#16302A", border: "1px solid #E2DCCC" }}
      />
      <button
        onClick={handleSubmit}
        disabled={saving}
        className="w-full rounded-xl py-3 font-bold text-sm"
        style={{ background: "#1F6F4D", color: "#FBF8F2" }}
      >
        {saving ? "جاري الإرسال..." : "نشر التنبيه"}
      </button>
    </div>
  );
}

// ===== الوثائق المطلوبة وطنية، نفسها فكل بلديات الجزائر =====
const NATIONAL_PROCEDURES = [
  {
    id: "naissance",
    name: "شهادة ميلاد",
    documents: ["دفتر العائلة", "بطاقة التعريف الوطنية"],
  },
  {
    id: "residence",
    name: "شهادة الإقامة",
    documents: ["بطاقة التعريف الوطنية", "فاتورة كهرباء/غاز أو عقد كراء حديث"],
  },
  {
    id: "casier",
    name: "صحيفة الحالة الجزائية",
    documents: ["شهادة ميلاد", "بطاقة التعريف الوطنية"],
  },
  {
    id: "mariage",
    name: "عقد الزواج",
    documents: [
      "شهادة ميلاد للزوجين",
      "بطاقة التعريف الوطنية للزوجين",
      "شهادة طبية لما قبل الزواج",
    ],
  },
];

// كي يكتب المستخدم بلدية، نبنيلو object بالوثائق الوطنية (وقت الانتظار/التقييم يبقاو بلا قيمة حتى يقيّمهم مستخدمين حقيقيين)
function buildMunicipality(name, wilaya) {
  return {
    id: `${wilaya}-${name}`.replace(/\s+/g, "-"),
    name: name.startsWith("بلدية") ? name : `بلدية ${name}`,
    wilaya,
    procedures: NATIONAL_PROCEDURES.map((p) => ({
      ...p,
      waitTime: "لا توجد تقييمات بعد",
      rating: 0,
      votes: 0,
    })),
  };
}

const ANNOUNCEMENTS = [
  {
    id: "n1",
    title: "قفة رمضان 2026",
    body: "بداية توزيع قفة رمضان بمقر البلدية. آخر أجل للتسجيل: 15 فيفري.",
    municipality: "بلدية وهران وسط",
    deadline: "15 فيفري 2026",
    type: "قفة",
  },
  {
    id: "n2",
    title: "المنحة المدرسية",
    body: "فتح باب التسجيل للمنحة المدرسية للموسم الجديد. حضّر ملفك قبل آخر أجل.",
    municipality: "بلدية السانيا",
    deadline: "30 أوت 2026",
    type: "منحة",
  },
  {
    id: "n3",
    title: "تجديد بطاقة التعريف",
    body: "آخر أجل لتجديد بطاقات التعريف الوطنية المنتهية الصلاحية لسنة 2025.",
    municipality: "بلدية مستغانم",
    deadline: "1 جويلية 2026",
    type: "وثيقة",
  },
];

function NotificationsView({ profile }) {
  const [announcements, setAnnouncements] = useState(ANNOUNCEMENTS);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const isAdmin = profile?.role === "admin";

  useEffect(() => {
    const q = query(collection(db, "announcements"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        if (items.length > 0) setAnnouncements(items);
        setLoading(false);
      },
      (error) => {
        console.error("Firestore error:", error);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  return (
    <div className="min-h-full" style={{ background: "#FBF8F2" }}>
      <div className="px-5 pt-8 pb-6" style={{ background: "#1F6F4D" }}>
        <h1
          className="text-2xl font-bold"
          style={{ color: "#FBF8F2", fontFamily: "'Tajawal', sans-serif" }}
        >
          التنبيهات
        </h1>
        <p className="text-sm mt-1" style={{ color: "#C9DCD0" }}>
          آخر المعلومات من بلديتك
        </p>
      </div>

      <div className="px-5 pt-5 flex flex-col gap-3">
        {isAdmin && !showAddForm && (
          <button
            onClick={() => setShowAddForm(true)}
            className="w-full rounded-2xl py-3 font-bold text-sm mb-1"
            style={{ background: "#1F6F4D", color: "#FBF8F2" }}
          >
            + إضافة تنبيه (موظف البلدية)
          </button>
        )}
        {isAdmin && showAddForm && (
          <AddAnnouncementForm
            municipality={`بلدية ${profile.baladiya}`}
            onDone={() => setShowAddForm(false)}
          />
        )}
        {announcements.map((a) => (
          <div
            key={a.id}
            className="rounded-2xl p-4"
            style={{ background: "#F1ECE1", border: "1px solid #E2DCCC" }}
          >
            <div className="flex items-center justify-between mb-2">
              <span
                className="text-xs font-bold px-2.5 py-1 rounded-full"
                style={{ background: "#E0EEE5", color: "#1F6F4D" }}
              >
                {a.type}
              </span>
              <span className="text-xs" style={{ color: "#8C8475" }}>
                {a.municipality}
              </span>
            </div>
            <h3 className="font-bold text-base mb-1.5" style={{ color: "#16302A" }}>
              {a.title}
            </h3>
            <p className="text-sm mb-3" style={{ color: "#6B6256" }}>
              {a.body}
            </p>
            <div
              className="flex items-center gap-1.5 text-xs font-bold"
              style={{ color: "#C9A227" }}
            >
              <Clock size={13} />
              آخر أجل: {a.deadline}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function BottomNav({ tab, setTab }) {
  const items = [
    { id: "home", label: "بلديتي", icon: Search },
    { id: "notifications", label: "تنبيهات", icon: Clock },
  ];
  return (
    <div
      className="absolute bottom-0 left-0 right-0 flex items-center justify-around py-2.5"
      style={{ background: "#FBF8F2", borderTop: "1px solid #E2DCCC" }}
    >
      {items.map((it) => {
        const active = tab === it.id;
        const Icon = it.icon;
        return (
          <button
            key={it.id}
            onClick={() => setTab(it.id)}
            className="flex flex-col items-center gap-1 px-6 py-1"
          >
            <Icon size={20} style={{ color: active ? "#1F6F4D" : "#A89F8E" }} />
            <span
              className="text-xs font-bold"
              style={{ color: active ? "#1F6F4D" : "#A89F8E" }}
            >
              {it.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
function StarRating({ rating }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={14}
          className={i <= Math.round(rating) ? "fill-current" : ""}
          style={{
            color: i <= Math.round(rating) ? "#C9A227" : "#D8D2C4",
          }}
        />
      ))}
    </div>
  );
}

function RateModal({ procedure, onClose, onSubmit }) {
  const [score, setScore] = useState(0);
  const [waitGuess, setWaitGuess] = useState("");

  return (
    <div
      className="fixed inset-0 flex items-end justify-center z-50"
      style={{ background: "rgba(20,30,25,0.45)" }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl p-6 pb-8"
        style={{ background: "#FBF8F2" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="w-10 h-1.5 rounded-full mx-auto mb-5"
          style={{ background: "#D8D2C4" }}
        />
        <h3
          className="text-lg font-bold mb-1"
          style={{ color: "#16302A", fontFamily: "'Tajawal', sans-serif" }}
        >
          قيّم تجربتك
        </h3>
        <p className="text-sm mb-4" style={{ color: "#6B6256" }}>
          {procedure.name} — ساعدنا نحسّنو المعلومة لباقي المواطنين
        </p>

        <div className="flex justify-center gap-2 mb-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <button key={i} onClick={() => setScore(i)}>
              <Star
                size={32}
                className={i <= score ? "fill-current" : ""}
                style={{ color: i <= score ? "#C9A227" : "#D8D2C4" }}
              />
            </button>
          ))}
        </div>

        <label
          className="text-sm font-medium block mb-2"
          style={{ color: "#16302A" }}
        >
          شحال دام الانتظار؟ (تقريبي)
        </label>
        <input
          value={waitGuess}
          onChange={(e) => setWaitGuess(e.target.value)}
          placeholder="مثال: 25 دقيقة"
          className="w-full rounded-xl px-4 py-3 mb-5 text-sm outline-none"
          style={{
            background: "#F1ECE1",
            color: "#16302A",
            border: "1px solid #E2DCCC",
          }}
        />

        <button
          onClick={() => {
            if (score > 0) onSubmit(score, waitGuess);
          }}
          className="w-full rounded-2xl py-4 font-bold text-base active:scale-95 transition-transform"
          style={{
            background: score > 0 ? "#1F6F4D" : "#D8D2C4",
            color: "#FBF8F2",
          }}
        >
          أرسل التقييم
        </button>
      </div>
    </div>
  );
}

function ProcedureDetail({ municipality, procedure, onBack, onRate }) {
  return (
    <div className="min-h-full" style={{ background: "#FBF8F2" }}>
      <div
        className="px-5 pt-6 pb-5 rounded-b-[28px]"
        style={{ background: "#1F6F4D" }}
      >
        <button
          onClick={onBack}
          className="flex items-center gap-1 mb-4"
          style={{ color: "#E6EFE9" }}
        >
          <ChevronLeft size={18} />
          <span className="text-sm">{municipality.name}</span>
        </button>
        <h2
          className="text-2xl font-bold mb-2"
          style={{ color: "#FBF8F2", fontFamily: "'Tajawal', sans-serif" }}
        >
          {procedure.name}
        </h2>
        <div className="flex items-center gap-4 mt-3">
          <div className="flex items-center gap-1.5">
            <Clock size={15} style={{ color: "#C9A227" }} />
            <span className="text-sm" style={{ color: "#E6EFE9" }}>
              {procedure.waitTime}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <StarRating rating={procedure.rating} />
            <span className="text-sm" style={{ color: "#E6EFE9" }}>
              {procedure.rating} ({procedure.votes})
            </span>
          </div>
        </div>
      </div>

      <div className="px-5 pt-6">
        <h3
          className="text-sm font-bold mb-3 flex items-center gap-2"
          style={{ color: "#16302A" }}
        >
          <FileText size={16} style={{ color: "#1F6F4D" }} />
          الوثائق المطلوبة
        </h3>
        <div className="space-y-2.5 mb-7">
          {procedure.documents.map((doc, i) => (
            <div
              key={i}
              className="flex items-center gap-3 rounded-xl px-4 py-3.5"
              style={{ background: "#F1ECE1" }}
            >
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                style={{ background: "#1F6F4D", color: "#FBF8F2" }}
              >
                {i + 1}
              </div>
              <span className="text-sm" style={{ color: "#16302A" }}>
                {doc}
              </span>
            </div>
          ))}
        </div>

        <button
          onClick={onRate}
          className="w-full rounded-2xl py-4 font-bold text-base mb-6 active:scale-95 transition-transform"
          style={{
            background: "#1F6F4D",
            color: "#FBF8F2",
          }}
        >
          عندك تجربة هنا؟ قيّمها
        </button>
      </div>
    </div>
  );
}

function MunicipalityView({ municipality, onBack, onSelectProcedure }) {
  return (
    <div className="min-h-full" style={{ background: "#FBF8F2" }}>
      <div className="px-5 pt-6 pb-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1 mb-4 text-sm"
          style={{ color: "#1F6F4D" }}
        >
          <ChevronLeft size={18} />
          البحث
        </button>
        <div className="flex items-center gap-2 mb-1">
          <MapPin size={16} style={{ color: "#C9A227" }} />
          <span className="text-xs" style={{ color: "#6B6256" }}>
            {municipality.wilaya}
          </span>
        </div>
        <h2
          className="text-2xl font-bold"
          style={{ color: "#16302A", fontFamily: "'Tajawal', sans-serif" }}
        >
          {municipality.name}
        </h2>
      </div>

      <div className="px-5 space-y-2.5">
        {municipality.procedures.map((proc) => (
          <button
            key={proc.id}
            onClick={() => onSelectProcedure(proc)}
            className="w-full text-right rounded-2xl px-4 py-4 flex items-center justify-between"
            style={{ background: "#F1ECE1" }}
          >
            <div>
              <div
                className="font-bold text-sm mb-1.5"
                style={{ color: "#16302A" }}
              >
                {proc.name}
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1">
                  <Clock size={12} style={{ color: "#1F6F4D" }} />
                  <span className="text-xs" style={{ color: "#6B6256" }}>
                    {proc.waitTime}
                  </span>
                </div>
                <StarRating rating={proc.rating} />
              </div>
            </div>
            <ChevronLeft
              size={18}
              style={{ color: "#A89F8E", transform: "rotate(180deg)" }}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

import {
  getWilayaList,
  getDairatsForWilaya,
  getBaladyiatsForDairaCode,
} from "@dzcode-io/leblad";

const WILAYAS_DATA = getWilayaList(["name_ar", "mattricule"]); // 48 ولاية الأساسية (الباقة قديمة، الـ10 ولايات الجديدة غير متوفرة بعد)

function getCommunesForWilaya(code) {
  try {
    const dairats = getDairatsForWilaya(Number(code));
    const communes = new Set();
    dairats.forEach((daira) => {
      const list = getBaladyiatsForDairaCode(daira.code);
      (list || []).forEach((b) => communes.add(b.name_ar || b.name));
    });
    return Array.from(communes);
  } catch (e) {
    console.error("Commune lookup error:", e);
    return [];
  }
}

function ProfileSetup({ onSave }) {
  const [wilayaCode, setWilayaCode] = useState("");
  const [baladiya, setBaladiya] = useState("");
  const communes = wilayaCode ? getCommunesForWilaya(wilayaCode) : [];
  const wilayaName =
    WILAYAS_DATA.find((w) => String(w.mattricule) === String(wilayaCode))?.name_ar || "";

  return (
    <div
      className="min-h-full flex flex-col px-6 pt-16 pb-8"
      style={{ background: "#1F6F4D" }}
      dir="rtl"
    >
      <h1
        className="text-2xl font-bold text-center mb-1"
        style={{ color: "#FBF8F2", fontFamily: "'Tajawal', sans-serif" }}
      >
        وين راك ساكن؟
      </h1>
      <p className="text-sm text-center mb-8" style={{ color: "#C9DCD0" }}>
        باش نوريك المعلومات المتعلقة ببلديتك
      </p>

      <div className="rounded-3xl p-5 flex-1" style={{ background: "#FBF8F2" }}>
        <label className="text-xs font-bold block mb-2" style={{ color: "#16302A" }}>
          الولاية
        </label>
        <select
          value={wilayaCode}
          onChange={(e) => {
            setWilayaCode(e.target.value);
            setBaladiya("");
          }}
          className="w-full rounded-xl px-4 py-3 mb-5 text-sm outline-none"
          style={{ background: "#F1ECE1", color: "#16302A", border: "1px solid #E2DCCC" }}
        >
          <option value="">اختار الولاية</option>
          {WILAYAS_DATA.map((w) => (
            <option key={w.mattricule} value={w.mattricule}>
              {w.name_ar}
            </option>
          ))}
        </select>

        <label className="text-xs font-bold block mb-2" style={{ color: "#16302A" }}>
          البلدية
        </label>
        {communes.length > 0 ? (
          <select
            value={baladiya}
            onChange={(e) => setBaladiya(e.target.value)}
            className="w-full rounded-xl px-4 py-3 mb-6 text-sm outline-none"
            style={{ background: "#F1ECE1", color: "#16302A", border: "1px solid #E2DCCC" }}
          >
            <option value="">اختار البلدية</option>
            {communes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        ) : (
          <input
            value={baladiya}
            onChange={(e) => setBaladiya(e.target.value)}
            placeholder={wilayaCode ? "اكتب اسم بلديتك (غير متوفرة فالقائمة)" : "اختار الولاية أولا"}
            disabled={!wilayaCode}
            className="w-full rounded-xl px-4 py-3 mb-6 text-sm outline-none"
            style={{ background: "#F1ECE1", color: "#16302A", border: "1px solid #E2DCCC" }}
          />
        )}

        <button
          onClick={() => wilayaCode && baladiya && onSave(wilayaName, baladiya)}
          disabled={!wilayaCode || !baladiya}
          className="w-full rounded-2xl py-3.5 font-bold text-sm"
          style={{
            background: wilayaCode && baladiya ? "#1F6F4D" : "#D8D2C4",
            color: "#FBF8F2",
          }}
        >
          تأكيد
        </button>
      </div>
    </div>
  );
}

function AuthScreen({ onGoogleSignIn, onEmailAuth, onGuest, authError }) {
  const [mode, setMode] = useState("signin"); // signin | signup
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <div
      className="min-h-full flex flex-col px-6 pt-16 pb-8"
      style={{ background: "#1F6F4D" }}
      dir="rtl"
    >
      <h1
        className="text-3xl font-bold text-center mb-1"
        style={{ color: "#FBF8F2", fontFamily: "'Tajawal', sans-serif" }}
      >
        بلديتي
      </h1>
      <p className="text-sm text-center mb-8" style={{ color: "#C9DCD0" }}>
        مرحبا بيك، سجل الدخول ولا كمل كزائر
      </p>

      <div className="rounded-3xl p-5 flex-1" style={{ background: "#FBF8F2" }}>
        <button
          onClick={onGoogleSignIn}
          className="w-full rounded-2xl py-3.5 font-bold text-sm mb-3 flex items-center justify-center gap-2"
          style={{ background: "#16302A", color: "#FBF8F2" }}
        >
          تسجيل الدخول بـ Google
        </button>

        <button
          disabled
          className="w-full rounded-2xl py-3.5 font-bold text-sm mb-5 flex items-center justify-center gap-2 opacity-50"
          style={{ background: "#E2DCCC", color: "#6B6256" }}
        >
          رقم التيليفون (قريبا)
        </button>

        <div className="flex items-center gap-2 mb-5">
          <div className="flex-1 h-px" style={{ background: "#E2DCCC" }} />
          <span className="text-xs" style={{ color: "#A89F8E" }}>
            ولا بـ الإيميل
          </span>
          <div className="flex-1 h-px" style={{ background: "#E2DCCC" }} />
        </div>

        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="الإيميل"
          className="w-full rounded-xl px-4 py-3 mb-3 text-sm outline-none"
          style={{ background: "#F1ECE1", color: "#16302A", border: "1px solid #E2DCCC" }}
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="الباسوورد"
          className="w-full rounded-xl px-4 py-3 mb-3 text-sm outline-none"
          style={{ background: "#F1ECE1", color: "#16302A", border: "1px solid #E2DCCC" }}
        />

        {authError && (
          <p className="text-xs mb-3 text-center" style={{ color: "#C0392B" }}>
            {authError}
          </p>
        )}

        <button
          onClick={() => onEmailAuth(email, password, mode)}
          className="w-full rounded-2xl py-3.5 font-bold text-sm mb-4"
          style={{ background: "#1F6F4D", color: "#FBF8F2" }}
        >
          {mode === "signin" ? "تسجيل الدخول" : "إنشاء حساب"}
        </button>

        <button
          onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
          className="w-full text-center text-xs font-bold mb-1"
          style={{ color: "#1F6F4D" }}
        >
          {mode === "signin" ? "مازال ما عندكش حساب؟ سجل" : "عندك حساب؟ دخل"}
        </button>
      </div>

      <button
        onClick={onGuest}
        className="w-full text-center text-sm font-bold pt-5"
        style={{ color: "#E6EFE9" }}
      >
        كمل كزائر بلا تسجيل ←
      </button>
    </div>
  );
}

function SearchView({ query, setQuery, results, onSelect, user, onSignOut }) {
  return (
    <div className="min-h-full" style={{ background: "#FBF8F2" }}>
      <div className="px-5 pt-8 pb-6" style={{ background: "#1F6F4D" }}>
        <div className="flex items-center justify-between mb-1">
          <h1
            className="text-2xl font-bold"
            style={{ color: "#FBF8F2", fontFamily: "'Tajawal', sans-serif" }}
          >
            بلديتي
          </h1>
          {user && (
            <button
              onClick={onSignOut}
              className="flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-full"
              style={{ background: "rgba(255,255,255,0.15)", color: "#FBF8F2" }}
            >
              <LogOut size={14} />
              {user.displayName ? user.displayName.split(" ")[0] : "خروج"}
            </button>
          )}
        </div>
        <p className="text-sm mb-5" style={{ color: "#C9DCD0" }}>
          الوثائق المطلوبة ووقت الانتظار، قبل ما تتحرك
        </p>
        <div
          className="flex items-center gap-2 rounded-xl px-4 py-3"
          style={{ background: "#FBF8F2" }}
        >
          <Search size={18} style={{ color: "#6B6256" }} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="دور على بلديتك..."
            className="flex-1 outline-none text-sm bg-transparent"
            style={{ color: "#16302A" }}
          />
        </div>
      </div>

      <div className="px-5 pt-6">
        {query && results.length === 0 && (
          <p className="text-sm text-center mt-10" style={{ color: "#A89F8E" }}>
            ماكاينة بلدية بهاد الاسم حاليا. غادي نزيدو أكثر قريبا.
          </p>
        )}
        {!query && (
          <p
            className="text-xs font-bold mb-3 px-1"
            style={{ color: "#8C8475", letterSpacing: "0.02em" }}
          >
            البلديات المتوفرة
          </p>
        )}
        <div className="flex flex-col gap-3">
          {results.map((m) => (
            <button
              key={m.id}
              onClick={() => onSelect(m)}
              className="w-full text-right rounded-2xl p-4 flex items-center gap-4"
              style={{
                background: "#F1ECE1",
                border: "1px solid #E2DCCC",
              }}
            >
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "#1F6F4D" }}
              >
                <MapPin size={22} style={{ color: "#FBF8F2" }} />
              </div>

              <div className="flex-1 min-w-0">
                <div
                  className="font-bold text-base mb-1"
                  style={{ color: "#16302A" }}
                >
                  {m.name}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="text-xs px-2 py-0.5 rounded-full font-medium"
                    style={{ background: "#E7DFC9", color: "#7A5C0E" }}
                  >
                    {m.wilaya}
                  </span>
                  <span className="text-xs" style={{ color: "#6B6256" }}>
                    {m.procedures.length} معاملات متوفرة
                  </span>
                </div>
              </div>

              <ChevronLeft
                size={20}
                className="flex-shrink-0"
                style={{ color: "#A89F8E", transform: "rotate(180deg)" }}
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function EBaladia() {
  const [query, setQuery] = useState("");
  const [municipality, setMunicipality] = useState(null);
  const [procedure, setProcedure] = useState(null);
  const [showRate, setShowRate] = useState(false);
  const [toast, setToast] = useState(false);
  const [tab, setTab] = useState("home");
  const [user, setUser] = useState(null);
  const [guestMode, setGuestMode] = useState(false);
  const [authError, setAuthError] = useState("");
  const [profile, setProfile] = useState(null);
  const [checkingProfile, setCheckingProfile] = useState(false);

  useEffect(() => {
    if (!user) return;
    setCheckingProfile(true);
    getDoc(doc(db, "users", user.uid))
      .then((snap) => {
        if (snap.exists()) setProfile(snap.data());
        else setProfile(null);
      })
      .catch((e) => console.error("Profile fetch error:", e))
      .finally(() => setCheckingProfile(false));
  }, [user]);

  const handleSaveProfile = async (wilaya, baladiya) => {
    try {
      await setDoc(doc(db, "users", user.uid), { wilaya, baladiya });
      setProfile({ wilaya, baladiya });
    } catch (e) {
      console.error("Profile save error:", e);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError("");
    try {
      const result = await FirebaseAuthentication.signInWithGoogle();
      setUser(result.user);
    } catch (e) {
      setAuthError("تعذر تسجيل الدخول بـGoogle. حاول من جديد.");
      console.error("Sign-in error:", e);
    }
  };

  const handleEmailAuth = async (email, password, mode) => {
    setAuthError("");
    try {
      const result =
        mode === "signup"
          ? await FirebaseAuthentication.createUserWithEmailAndPassword({ email, password })
          : await FirebaseAuthentication.signInWithEmailAndPassword({ email, password });
      setUser(result.user);
    } catch (e) {
      setAuthError("خطأ: تأكد من الإيميل/الباسوورد (الباسوورد خاصو 6 حروف على الأقل).");
      console.error("Email auth error:", e);
    }
  };

  const handleSignOut = async () => {
    try {
      await FirebaseAuthentication.signOut();
      setUser(null);
      setGuestMode(false);
    } catch (e) {
      console.error("Sign-out error:", e);
    }
  };

  const myMunicipality = profile ? buildMunicipality(profile.baladiya, profile.wilaya) : null;
  const results = query
    ? [buildMunicipality(query, profile?.wilaya || "")]
    : myMunicipality
    ? [myMunicipality]
    : [];

  const handleSubmitRating = () => {
    setShowRate(false);
    setToast(true);
    setTimeout(() => setToast(false), 2200);
  };

  return (
    <div
      dir="rtl"
      className="w-full flex justify-center"
      style={{ fontFamily: "'Tajawal', sans-serif", height: "100vh" }}
    >
      <div
        className="w-full max-w-md relative overflow-y-auto"
        style={{ background: "#FBF8F2", height: "100vh", paddingBottom: "72px" }}
      >
        {!user && !guestMode ? (
          <AuthScreen
            onGoogleSignIn={handleGoogleSignIn}
            onEmailAuth={handleEmailAuth}
            onGuest={() => setGuestMode(true)}
            authError={authError}
          />
        ) : user && !profile && !checkingProfile ? (
          <ProfileSetup onSave={handleSaveProfile} />
        ) : (
          <>
        {tab === "home" && !municipality && (
          <SearchView
            query={query}
            setQuery={setQuery}
            results={results}
            onSelect={setMunicipality}
            user={user}
            onSignOut={handleSignOut}
          />
        )}
        {tab === "home" && municipality && !procedure && (
          <MunicipalityView
            municipality={municipality}
            onBack={() => setMunicipality(null)}
            onSelectProcedure={setProcedure}
          />
        )}
        {tab === "home" && municipality && procedure && (
          <ProcedureDetail
            municipality={municipality}
            procedure={procedure}
            onBack={() => setProcedure(null)}
            onRate={() => setShowRate(true)}
          />
        )}
        {tab === "notifications" && <NotificationsView profile={profile} />}

        {showRate && (
          <RateModal
            procedure={procedure}
            onClose={() => setShowRate(false)}
            onSubmit={handleSubmitRating}
          />
        )}

        {toast && (
          <div
            className="fixed bottom-20 left-1/2 -translate-x-1/2 rounded-full px-5 py-2.5 text-sm font-bold"
            style={{ background: "#16302A", color: "#FBF8F2" }}
          >
            تقييمك توصل، شكرا!
          </div>
        )}

        <div
          className="fixed bottom-0 left-0 right-0 flex items-center justify-around py-2.5 mx-auto"
          style={{
            background: "#FBF8F2",
            borderTop: "1px solid #E2DCCC",
            maxWidth: "448px",
          }}
        >
          {[
            { id: "home", label: "بلديتي", icon: Search },
            { id: "notifications", label: "تنبيهات", icon: Clock },
          ].map((it) => {
            const active = tab === it.id;
            const Icon = it.icon;
            return (
              <button
                key={it.id}
                onClick={() => setTab(it.id)}
                className="flex flex-col items-center gap-1 px-6 py-1"
              >
                <Icon size={20} style={{ color: active ? "#1F6F4D" : "#A89F8E" }} />
                <span
                  className="text-xs font-bold"
                  style={{ color: active ? "#1F6F4D" : "#A89F8E" }}
                >
                  {it.label}
                </span>
              </button>
            );
          })}
        </div>
        </>
        )}
      </div>
    </div>
  );
}