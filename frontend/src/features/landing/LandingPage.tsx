import { useQuery } from "@tanstack/react-query";
import { Link, Navigate } from "react-router-dom";
import { Brand } from "@/components/Brand";
import { Spinner } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthContext";
import { homePath } from "@/features/auth/homePath";
import { listPublicCourses } from "@/features/public/api";
import { HonorSection } from "@/features/honor/HonorSection";
import { ReviewsSection } from "@/features/reviews/ReviewsSection";
import { HeroArt, icons } from "./art";
import { useSite, type Site } from "./siteConfig";

const features = [
  { icon: icons.live, title: "حصص مباشرة", text: "جدول واضح برابط الدخول، وسجل حضور لكل حصة." },
  { icon: icons.assignment, title: "واجبات وتصحيح", text: "ارفع حلّك قبل الموعد وشاهد درجتك وملاحظات مدرّسك." },
  { icon: icons.quiz, title: "اختبارات إلكترونية", text: "مؤقّت ونتيجة فورية، وتراجع إجاباتك بعد التسليم." },
  { icon: icons.course, title: "كورسات مسجّلة", text: "دروس مرتبة في وحدات مع مرفقاتها ونسبة تقدّمك." },
  { icon: icons.parent, title: "متابعة ولي الأمر", text: "حضور وواجبات ونتائج ابنه أولاً بأول، دون أن يرى غيره." },
  { icon: icons.wallet, title: "مدفوعات منظّمة", text: "ارفع إيصال الدفع وتابع حالته حتى الاعتماد." },
];

const makeSteps = (teacher: string) => [
  { title: "أنشئ حسابك", text: "بالبريد الإلكتروني ورقم الجوال، وتدخل صفحتك فوراً." },
  { title: "تصفّح الكورسات المفتوحة", text: "تجد ما فتحه المدرس للجميع وللمسجّلين دون اشتراك." },
  { title: `اشترك مع ${teacher}`, text: "يضيفك إلى مجموعتك أو كورسك فتظهر لك الحصص والواجبات والاختبارات." },
];

const faqs = (teacher: string) => [
  { q: "هل التسجيل مجاني؟", a: "نعم، إنشاء الحساب مجاني. تدخل صفحتك فوراً وتتصفح الكورسات المفتوحة، أما الحصص والواجبات الخاصة فتظهر بعد أن يضيفك المدرس إلى مجموعتك أو كورسك." },
  { q: `كيف أشترك مع ${teacher}؟`, a: "أنشئ حسابك أولاً، ثم تواصل مع المدرس ليضيفك إلى المجموعة المناسبة لصفّك. وتتابع حالة الدفع من صفحتك." },
  { q: "هل يستطيع ولي الأمر المتابعة؟", a: "نعم، لولي الأمر حساب خاص يرى منه حضور ابنه وواجباته ونتائجه فقط." },
  { q: "هل أستطيع استخدامها من الجوال؟", a: "نعم، الموقع يعمل على الجوال، ويمكنك تثبيته كتطبيق من زر «تثبيت التطبيق على الجوال»." },
];

const primaryBtn = "rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white shadow-[0_8px_24px_rgb(47_79_176/0.28)] transition hover:-translate-y-0.5 hover:bg-indigo-700";
const secondaryBtn = "rounded-xl border border-slate-200 bg-white px-6 py-3 font-semibold text-slate-800 hover:bg-slate-50";

function TeacherPortrait({ name, SITE }: { name: string; SITE: Site }) {
  return (
    <div className="relative mx-auto w-full max-w-sm">
      <div className="absolute -bottom-4 -start-4 h-full w-full rounded-[2rem] bg-indigo-100" aria-hidden />
      <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] border-4 border-white bg-indigo-50 shadow-[0_20px_60px_rgb(47_79_176/0.18)]">
        {SITE.photoUrl ? (
          <img src={SITE.photoUrl} alt={name} className="h-full w-full object-cover" />
        ) : (
          <HeroArt />
        )}
      </div>
      <div className="card absolute -end-3 top-8 flex items-center gap-2 px-3 py-2 text-sm font-semibold text-slate-800">
        <span className="text-indigo-600">{icons.live}</span>حصص مباشرة
      </div>
      <div className="card absolute -start-3 bottom-16 flex items-center gap-2 px-3 py-2 text-sm font-semibold text-slate-800">
        <span className="text-indigo-600">{icons.quiz}</span>اختبارات وواجبات
      </div>
    </div>
  );
}

function OpenCourses({ teacher }: { teacher: string }) {
  const q = useQuery({ queryKey: ["public-courses"], queryFn: listPublicCourses, retry: false });
  if (!q.data || q.data.length === 0) return null;
  return (
    <section id="open" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16">
      <div className="mb-8 max-w-2xl">
        <h2 className="text-3xl font-bold">ابدأ التعلّم الآن بدون حساب</h2>
        <p className="mt-2 text-slate-600">كورسات مفتوحة من {teacher} لكل من يريد أن يجرّب.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {q.data.map((c) => (
          <Link
            key={c.id}
            to={`/courses/${c.id}`}
            className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <span className="mb-3 w-fit rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">مفتوح للجميع</span>
            <h3 className="text-lg font-bold">{c.title}</h3>
            <p className="mt-1 text-sm text-slate-500">
              {c.subjectName} · {c.gradeName} · {c.lessonsCount} درس
            </p>
            {c.description && <p className="mt-3 line-clamp-3 leading-7 text-slate-600">{c.description}</p>}
            <span className="mt-4 text-sm font-semibold text-indigo-700">افتح الكورس ←</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function LandingPage() {
  const { user, loading } = useAuth();
  const SITE = useSite();
  if (loading) return <Spinner />;
  if (user) return <Navigate to={homePath(user.roles)} replace />;

  const hasName = SITE.teacherName.length > 0;
  const teacher = hasName ? `الأستاذ ${SITE.teacherName}` : "مدرّسك";
  const steps = makeSteps(teacher);
  const hasContact = !!(SITE.whatsapp || SITE.email);
  const chips = [SITE.subject && `مدرّس ${SITE.subject}`, SITE.stages && SITE.stages].filter(Boolean) as string[];

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 border-b border-slate-100 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Brand sub={hasName ? teacher : undefined} />
          <nav className="flex items-center gap-1 sm:gap-2">
            <a href="#features" className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:text-slate-900 md:inline">
              المميزات
            </a>
            <a href="#join" className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:text-slate-900 md:inline">
              كيف تبدأ
            </a>
            <a href="#faq" className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:text-slate-900 md:inline">
              أسئلة شائعة
            </a>
            <Link to="/login" className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
              تسجيل الدخول
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero: the teacher first */}
      <section className="relative overflow-hidden bg-gradient-to-b from-indigo-50 via-white to-white">
        <div aria-hidden className="dots pointer-events-none absolute -top-10 start-0 h-72 w-72 opacity-60 [mask-image:radial-gradient(circle,black,transparent_70%)]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:py-20">
          <div className="space-y-6">
            {chips.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {chips.map((c) => (
                  <span key={c} className="rounded-full bg-indigo-100 px-3.5 py-1 text-sm font-semibold text-indigo-700">
                    {c}
                  </span>
                ))}
              </div>
            )}
            <h1 className="text-4xl font-bold leading-[1.25] md:text-5xl">
              {hasName ? teacher : "منصة مدرّسك الخاصة"}
            </h1>
            <p className="max-w-xl text-lg leading-8 text-slate-600">
              {SITE.bio || `منصتي الخاصة لطلابي: ${SITE.subject ? `دروس ${SITE.subject}، ` : ""}حصص مباشرة وواجبات واختبارات ومتابعة دقيقة لولي الأمر، في مكان واحد منظّم.`}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/login" className={primaryBtn}>
                تسجيل الدخول
              </Link>
              <Link to="/register" className={secondaryBtn}>
                إنشاء حساب طالب
              </Link>
            </div>
            <p className="text-sm text-slate-500">أنشئ حساباً مجانياً وادخل صفحتك فوراً، ويضيفك {teacher} إلى مجموعاته وكورساته عند الاشتراك.</p>
          </div>
          <TeacherPortrait name={teacher} SITE={SITE} />
        </div>
      </section>

      {SITE.stats.length > 0 && (
        <section className="border-y border-slate-100 bg-white">
          <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-y-6 px-4 py-8 md:grid-cols-4">
            {SITE.stats.map((s) => (
              <div key={s.label} className="text-center">
                <dd className="text-3xl font-bold text-indigo-700">{s.value}</dd>
                <dt className="mt-1 text-sm text-slate-500">{s.label}</dt>
              </div>
            ))}
          </dl>
        </section>
      )}

      <HonorSection />

      <OpenCourses teacher={teacher} />

      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16">
        <div className="mb-10 max-w-2xl">
          <h2 className="text-3xl font-bold">كل ما تحتاجه لدراستك في مكان واحد</h2>
          <p className="mt-2 text-slate-600">أدوات بسيطة صُمّمت لطلاب {teacher} وأولياء أمورهم.</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <article key={f.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">{f.icon}</div>
              <h3 className="text-lg font-bold">{f.title}</h3>
              <p className="mt-1.5 leading-7 text-slate-600">{f.text}</p>
            </article>
          ))}
        </div>
      </section>

      <ReviewsSection />

      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-16">
        <h2 className="mb-6 text-3xl font-bold">أسئلة شائعة</h2>
        <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {faqs(teacher).map((f) => (
            <details key={f.q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-slate-900">
                {f.q}
                <span aria-hidden className="text-indigo-600 transition-transform group-open:rotate-45">＋</span>
              </summary>
              <p className="mt-2 leading-7 text-slate-600">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section id="join" className="scroll-mt-20 bg-slate-50">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="mb-10 text-3xl font-bold">كيف تبدأ</h2>
          <ol className="grid gap-8 md:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-lg font-bold text-white">{i + 1}</span>
                <div>
                  <h3 className="font-bold">{s.title}</h3>
                  <p className="mt-1 leading-7 text-slate-600">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-indigo-600 p-8 text-white md:flex-row md:items-center md:p-12">
          <div>
            <h2 className="text-2xl font-bold text-white md:text-3xl">هل أنت من طلاب {teacher}؟</h2>
            <p className="mt-2 text-indigo-100">ادخل إلى حسابك، أو أنشئ حساباً جديداً في دقيقة.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/login" className="rounded-xl bg-white px-6 py-3 font-semibold text-indigo-700 hover:bg-indigo-50">
              تسجيل الدخول
            </Link>
            <Link to="/register" className="rounded-xl border border-white/40 px-6 py-3 font-semibold text-white hover:bg-white/10">
              إنشاء حساب
            </Link>
          </div>
        </div>
      </section>

      {SITE.whatsapp && (
        <a
          href={`https://wa.me/${SITE.whatsapp}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="تواصل عبر واتساب"
          className="fixed bottom-5 start-5 z-10 flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-emerald-700"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.4.6c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.1.1.6-.1 1.2z" />
          </svg>
          <span className="hidden sm:inline">تواصل معنا</span>
        </a>
      )}

      <footer className="border-t border-slate-100">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-slate-600">
          <Brand />
          {hasContact && (
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-semibold text-slate-700">للتواصل:</span>
              {SITE.whatsapp && (
                <a href={`https://wa.me/${SITE.whatsapp}`} target="_blank" rel="noopener noreferrer" className="hover:text-indigo-700">
                  واتساب
                </a>
              )}
              {SITE.email && (
                <a href={`mailto:${SITE.email}`} dir="ltr" className="hover:text-indigo-700">
                  {SITE.email}
                </a>
              )}
            </div>
          )}
          <span>© {new Date().getFullYear()} {hasName ? teacher : "نبراس"}</span>
        </div>
      </footer>
    </div>
  );
}
