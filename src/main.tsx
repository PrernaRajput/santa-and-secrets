import React, {useEffect, useState} from "react";
import {createRoot} from "react-dom/client";
import {AnimatePresence, motion} from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Gift,
  MapPin,
  UserRound,
  Tag,
  Sparkles,
  LockKeyhole,
  CalendarDays,
  Heart,
  Music2,
  Camera,
  BookOpen,
  Gamepad2,
  Plane,
  Coffee,
  Palette,
  Dumbbell,
  Film,
  Leaf,
  PawPrint,
  Utensils,
  Shirt,
  Plus,
  X,
  Check,
  Volume2,
} from "lucide-react";
import "./style.css";

type Theme = "winter" | "chocolate" | "mischief";
type Screen =
  | "welcome"
  | "details"
  | "avatar"
  | "join"
  | "joined"
  | "reveal"
  | "match";
const hobbies = [
  ["📚", "Reading"],
  ["🎮", "Gaming"],
  ["🎨", "Art"],
  ["🎵", "Music"],
  ["✈️", "Travel"],
  ["🍫", "Chocolate"],
  ["🍳", "Cooking"],
  ["🏋️", "Fitness"],
  ["🎬", "Movies"],
  ["🧴", "Skincare"],
  ["☕", "Coffee"],
  ["🐱", "Pets"],
  ["🌿", "Plants"],
  ["📷", "Photography"],
  ["💻", "Technology"],
  ["🧸", "Collectibles"],
  ["👗", "Fashion"],
  ["🍰", "Baking"],
];
const avatars = [
  ["🎅🏻", "Santa helper"],
  ["🧑🏻‍🎄", "Winter wonder"],
  ["🧝🏻‍♀️", "Little elf"],
  ["🧝🏻‍♂️", "Jolly elf"],
  ["🧑🏻‍🎤", "Holiday star"],
  ["👩🏻‍🦰", "Cozy redhead"],
  ["👨🏽‍🦱", "Snow day"],
  ["👩🏾‍🦱", "Winter glow"],
  ["🧑🏼‍🦰", "Reindeer pal"],
  ["👩🏻‍🎨", "Festive artist"],
  ["👨🏻‍💻", "Holiday nerd"],
  ["👩🏼‍🍳", "Cookie baker"],
  ["🐧", "Penguin pal"],
  ["🐻‍❄️", "Polar friend"],
  ["🦌", "Rudolph"],
  ["☃️", "Snow friend"],
  ["🧑🏿‍🎄", "Merry maker"],
  ["👩🏽‍🎄", "Gift giver"],
  ["🧑🏻", "Snow explorer"],
  ["👩🏾", "Party sparkle"],
];
const themes: Theme[] = ["winter", "chocolate", "mischief"];
const themeNames: Record<Theme, string> = {
  winter: "Winter wonderland",
  chocolate: "Chocolate edition",
  mischief: "Santa’s mischief",
};

function App() {
  const [loading, setLoading] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [screen, setScreen] = useState<Screen>("welcome");
  const [theme, setTheme] = useState<Theme>("winter");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [custom, setCustom] = useState("");
  const [avatar, setAvatar] = useState(0);
  const [gender, setGender] = useState("All");
  const [noCount, setNoCount] = useState(0);
  const [scratch, setScratch] = useState(false);
  const [toast, setToast] = useState("");
  useEffect(() => {
    const started = Date.now();
    const tick = window.setInterval(() => {
      const elapsed = Date.now() - started;
      const progress = Math.min(100, Math.round((elapsed / 3000) * 100));
      setLoadingProgress(progress);
      if (progress >= 100) {
        window.clearInterval(tick);
        window.setTimeout(() => setLoading(false), 220);
      }
    }, 45);
    return () => window.clearInterval(tick);
  }, []);
  useEffect(() => {
    const raw = localStorage.getItem("ss-demo");
    if (raw) {
      try {
        const d = JSON.parse(raw);
        setName(d.name || "");
        setAddress(d.address || "");
        setSelected(d.selected || []);
        setAvatar(d.avatar || 0);
        setTheme(d.theme || "winter");
      } catch {}
    }
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  const save = () =>
    localStorage.setItem(
      "ss-demo",
      JSON.stringify({name, address, selected, avatar, theme}),
    );
  const notify = (s: string) => {
    setToast(s);
    setTimeout(() => setToast(""), 2300);
  };
  const addHobby = (h: string) => {
    if (selected.includes(h)) {
      setSelected(selected.filter((x) => x !== h));
      return;
    }
    if (selected.length >= 5) {
      notify("Whoa! Santa only has room for 5 clues! 🎅");
      return;
    }
    setSelected([...selected, h]);
  };
  const addCustom = () => {
    const v = custom.trim();
    if (!v) return;
    if (selected.some((x) => x.toLowerCase() === v.toLowerCase())) {
      notify("That hobby is already on your list!");
      return;
    }
    if (selected.length >= 5) {
      notify("Whoa! Santa only has room for 5 clues! 🎅");
      return;
    }
    setSelected([...selected, v]);
    setCustom("");
  };
  const next = () => {
    if (!name.trim() || !address.trim()) {
      notify("Please add your name and delivery address");
      return;
    }
    if (!selected.length) {
      notify("Pick at least one hobby for Santa!");
      return;
    }
    save();
    setScreen("avatar");
  };
  const proceed = () => {
    save();
    setScreen("join");
  };
  const join = () => {
    save();
    setScreen("joined");
  };
  const title =
    screen === "details"
      ? "Tell Santa where to send the magic ✨"
      : screen === "avatar"
        ? "Choose your avatar"
        : screen === "join"
          ? "Wanna join Secret Santa? 🎁"
          : screen === "joined"
            ? "You’re in! 🎉"
            : screen === "reveal"
              ? "It’s reveal time!"
              : "Your Secret Santa match!";
  const changeTheme = (d: number) => {
    const i = themes.indexOf(theme);
    setTheme(themes[(i + d + themes.length) % themes.length]);
  };
  return (
    <main className={`app theme-${theme}`}>
      <AnimatePresence>
        {loading && (
          <motion.div
            className="startup-screen"
            role="status"
            aria-label={`Santa is wrapping up the surprises. Loading ${loadingProgress}%`}
            initial={{opacity: 1}}
            exit={{opacity: 0, scale: 1.025}}
            transition={{duration: 0.55, ease: "easeInOut"}}
          >
            <img src="/images/desi-santa-loading.png" alt="" className="startup-art" />
            <div className="startup-snow" aria-hidden="true">
              {Array.from({length: 32}, (_, i) => <i key={i} style={{left: `${(i * 37) % 100}%`, animationDelay: `${(i % 11) * -0.7}s`, animationDuration: `${4 + (i % 6)}s`}} />)}
            </div>
            <div className="startup-copy">
              <motion.div className="startup-santa" animate={{x: [0, 7, 0], y: [0, -4, 0], rotate: [-1, 1, -1]}} transition={{duration: 2.1, repeat: Infinity, ease: "easeInOut"}}>🎅🏽</motion.div>
              <div className="startup-title"><span>🎁</span><strong>Secret Santa</strong></div>
              <p>Santa is wrapping up the surprises…</p>
              <div className="candy-progress" aria-hidden="true"><motion.i animate={{width: `${loadingProgress}%`}} transition={{ease: "linear", duration: 0.08}} /></div>
              <small>Loading… {loadingProgress}%</small>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className='snow-layer' aria-hidden='true'>
        {Array.from({length: 24}, (_, i) => (
          <i
            key={i}
            style={{
              left: `${(i * 41) % 100}%`,
              animationDelay: `${(i % 8) * -1.7}s`,
              animationDuration: `${8 + (i % 7)}s`,
            }}
          />
        ))}
      </div>
      <header className='topbar'>
        <button
          className='icon-button'
          aria-label='Back'
          onClick={() =>
            setScreen(
              screen === "details"
                ? "welcome"
                : screen === "avatar"
                  ? "details"
                  : screen === "join"
                    ? "avatar"
                    : "welcome",
            )
          }
        >
          <ArrowLeft />
        </button>
        <div className='brand'>
          <span className='brand-mark'>🎅</span>
          <div>
            <b>Secret Santa</b>
            <small>GIFT · GUESS · GIGGLE</small>
          </div>
        </div>
        <button
          className='icon-button gift-icon'
          aria-label='My gift'
          onClick={() => setScreen("reveal")}
        >
          <Gift />
        </button>
      </header>
      <div className='theme-switch' aria-label='Choose a theme'>
        <button onClick={() => changeTheme(-1)} aria-label='Previous theme'>
          <ArrowLeft />
        </button>
        <span>
          <Sparkles size={14} />
          {themeNames[theme]}
        </span>
        <button onClick={() => changeTheme(1)} aria-label='Next theme'>
          <ArrowRight />
        </button>
      </div>
      <AnimatePresence mode='wait'>
        <motion.section
          className='scene'
          key={screen}
          initial={{opacity: 0, y: 18}}
          animate={{opacity: 1, y: 0}}
          exit={{opacity: 0, y: -14}}
          transition={{duration: 0.32}}
        >
          {screen === "welcome" && (
            <>
              <div className='hero'>
                <div className='hero-halo' />
                <div className='hero-santa'>🎅</div>
                <div className='hero-reindeer'>🦌</div>
                <div className='logo-badge'>
                  <span className='logo-small'>A little mystery, a lot of</span>
                  <strong>
                    Secret
                    <br />
                    <em>Santa</em>
                  </strong>
                  <span className='logo-ribbon'>Gift · Guess · Giggle ✨</span>
                </div>
                <div className='hero-copy'>
                  <h1>
                    Ready to join
                    <br />
                    <span>Secret Santa?</span>
                  </h1>
                  <p>
                    Find your person. Pick a perfect gift.
                    <br />
                    Keep the magic a secret. 🎁
                  </p>
                </div>
                <div className='steps-preview'>
                  <div>
                    <span>📝</span>
                    <b>
                      Add your
                      <br />
                      details
                    </b>
                  </div>
                  <div>
                    <span>🎨</span>
                    <b>
                      Pick your
                      <br />
                      avatar
                    </b>
                  </div>
                  <div>
                    <span>🎁</span>
                    <b>
                      Reveal your
                      <br />
                      giftee
                    </b>
                  </div>
                </div>
                <button
                  className='primary'
                  onClick={() => setScreen("details")}
                >
                  Let’s begin <ArrowRight />
                </button>
                <p className='microcopy'>
                  <LockKeyhole size={13} /> Your invitation is personal and
                  private
                </p>
              </div>
            </>
          )}
          {screen === "details" && (
            <>
              <div className='step-indicator'>
                <span className='active'>1</span>
                <i />
                <span>2</span>
                <small>YOUR DETAILS</small>
              </div>
              <div className='card'>
                <div className='card-decoration'>❄️</div>
                <h1>{title}</h1>
                <p className='subtitle'>
                  Tell us a little about yourself so your Santa can find the
                  perfect gift.
                </p>
                <label className='field-label'>
                  <UserRound size={18} /> Your name <b>*</b>
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder='Full name'
                  maxLength={80}
                />
                <label className='field-label'>
                  <MapPin size={18} /> Delivery address <b>*</b>
                </label>
                <textarea
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder='Address, city, state and PIN code'
                  rows={3}
                />
                <div className='import-head'>
                  <span>📍 Import address from</span>
                  <small>Paste it in below</small>
                </div>
                <div className='providers'>
                  {[
                    ["blinkit", "#f4c929"],
                    ["amazon", "#171717"],
                    ["zomato", "#e44847"],
                    ["Flipkart", "#2875dd"],
                  ].map(([x, c]) => (
                    <button
                      style={{"--provider": c} as React.CSSProperties}
                      onClick={() =>
                        notify(
                          `Open ${x} and copy your saved delivery address, then paste it above.`,
                        )
                      }
                      key={x}
                    >
                      {x}
                    </button>
                  ))}
                </div>
                <div className='hobby-title'>
                  <div>
                    <Tag size={19} />
                    <b>Your hobbies / interests</b>
                    <sup>*</sup>
                  </div>
                  <small>Pick up to 5 · {selected.length}/5</small>
                </div>
                <div className='chips'>
                  {hobbies.map(([emoji, h]) => (
                    <button
                      key={h}
                      className={selected.includes(h) ? "selected" : ""}
                      onClick={() => addHobby(h)}
                    >
                      <span>{emoji}</span>
                      {h}
                      {selected.includes(h) && <Check size={14} />}
                    </button>
                  ))}
                </div>
                <div className='custom-row'>
                  <Plus size={18} />
                  <input
                    value={custom}
                    onChange={(e) => setCustom(e.target.value)}
                    placeholder='Add your own hobby…'
                    maxLength={28}
                    onKeyDown={(e) =>
                      e.key === "Enter" && (e.preventDefault(), addCustom())
                    }
                  />
                  <button onClick={addCustom}>Add</button>
                </div>
                {selected.some((s) => !hobbies.some((h) => h[1] === s)) && (
                  <div className='custom-tags'>
                    {selected
                      .filter((s) => !hobbies.some((h) => h[1] === s))
                      .map((s) => (
                        <button onClick={() => addHobby(s)} key={s}>
                          {s} <X size={12} />
                        </button>
                      ))}
                  </div>
                )}
                <button className='primary card-cta' onClick={next}>
                  Continue <ArrowRight />
                </button>
              </div>
            </>
          )}
          {screen === "avatar" && (
            <>
              <div className='step-indicator'>
                <span className='done'>✓</span>
                <i />
                <span className='active'>2</span>
                <small>CHOOSE YOUR AVATAR</small>
              </div>
              <div className='card avatar-card'>
                <div className='card-decoration'>✨</div>
                <h1>{title}</h1>
                <p className='subtitle'>
                  Pick the character that feels like you. No labels, just
                  holiday spirit.
                </p>
                <div className='filter-tabs'>
                  {["All", "Feminine", "Masculine", "Neutral"].map((x) => (
                    <button
                      onClick={() => setGender(x)}
                      className={gender === x ? "on" : ""}
                      key={x}
                    >
                      {x}
                    </button>
                  ))}
                </div>
                <div className='avatar-grid'>
                  {avatars.map(([emoji, label], i) => (
                    <button
                      key={i}
                      className={avatar === i ? "chosen" : ""}
                      onClick={() => setAvatar(i)}
                      aria-label={label}
                    >
                      <span>{emoji}</span>
                      {avatar === i && (
                        <i>
                          <Check size={13} />
                        </i>
                      )}
                    </button>
                  ))}
                </div>
                <button className='primary card-cta' onClick={proceed}>
                  Save avatar <ArrowRight />
                </button>
              </div>
            </>
          )}
          {screen === "join" && (
            <div className='card question-card'>
              <div className='card-decoration'>🎅</div>
              <div className='mascot'>
                🎅🏻 <span>🦌</span>
              </div>
              <h1>{title}</h1>
              <p className='subtitle'>
                There’s only one correct answer. Santa is watching! 👀
              </p>
              <div className='consent-note'>
                <Heart size={18} /> Joining is completely your choice. You can
                leave this invitation at any time.
              </div>
              <div className='join-actions'>
                <button className='yes-button' onClick={join}>
                  Yes, join! <span>🎉</span>
                </button>
                <button
                  className='no-button'
                  onMouseEnter={() => setNoCount(noCount + 1)}
                  onTouchStart={() => setNoCount(noCount + 1)}
                  onClick={() => setNoCount(noCount + 1)}
                  style={{
                    transform: `translate(${noCount % 2 ? 20 : -14}px,${noCount % 3 ? 0 : -5}px)`,
                  }}
                >
                  No thanks
                </button>
              </div>
              <div className='quip'>
                {
                  [
                    "Nice try! 😜",
                    "Santa said NO to your NO! 🎅",
                    "Aise kaise? Join karo! 😂",
                    "Rudolph is judging you! 🦌",
                    "The NO button has left the chat! 💨",
                  ][noCount % 5]
                }
              </div>
              <button
                className='quiet-button'
                onClick={() => setScreen("welcome")}
              >
                Maybe another time
              </button>
            </div>
          )}
          {screen === "joined" && (
            <div className='card success-card'>
              <div className='success-santa'>🎅🏻🎁</div>
              <div className='success-check'>
                <Check />
              </div>
              <h1>{title}</h1>
              <p className='subtitle'>
                Your details are saved on this device. The big reveal is coming
                soon!
              </p>
              <div className='countdown'>
                <span>
                  <b>24</b>
                  <small>DAYS</small>
                </span>
                <span>
                  <b>08</b>
                  <small>HOURS</small>
                </span>
                <span>
                  <b>12</b>
                  <small>MINS</small>
                </span>
              </div>
              <div className='date-pill'>
                <CalendarDays size={18} /> Reveal day · 24 Dec · 8:00 PM
              </div>
              <p className='privacy-line'>
                <LockKeyhole size={15} /> Your match stays secret until reveal
                time
              </p>
              <button
                className='primary card-cta'
                onClick={() => setScreen("reveal")}
              >
                Preview reveal card <ArrowRight />
              </button>
              <button
                className='text-link'
                onClick={() => setScreen("details")}
              >
                Edit my details
              </button>
            </div>
          )}
          {screen === "reveal" && (
            <div className='card reveal-card'>
              <div className='card-decoration'>🎄</div>
              <div className='reveal-art'>🎁</div>
              <h1>
                {scratch
                  ? "Your Secret Santa is…"
                  : "Scratch to reveal your Secret Santa!"}
              </h1>
              <p className='subtitle'>
                {scratch
                  ? "Meet your giftee and get ready to make their holiday."
                  : "Give the golden gift a scratch to uncover your match."}
              </p>
              <button
                className={`scratch-area ${scratch ? "revealed" : ""}`}
                onClick={() => setScratch(true)}
                onPointerMove={(e) => {
                  if (e.buttons === 1) setScratch(true);
                }}
              >
                <span>{scratch ? "Ananya Sharma" : "🎁"}</span>
                {!scratch && <small>Tap or scratch here</small>}
              </button>
              {scratch && (
                <>
                  <div className='match-summary'>
                    <span>📚 Reading</span>
                    <span>🎨 Art</span>
                    <span>☕ Coffee</span>
                  </div>
                  <button
                    className='address-link'
                    onClick={() =>
                      notify("Recipient address is protected in this preview.")
                    }
                  >
                    {" "}
                    <MapPin size={17} /> View delivery details
                  </button>
                  <div className='thanks'>
                    <Volume2 size={17} /> Faaaaah! Make their day magical 💝
                  </div>
                </>
              )}
              <button className='text-link' onClick={() => setScreen("joined")}>
                Back to countdown
              </button>
            </div>
          )}
          {screen === "match" && (
            <div className='card'>
              <h1>Your Secret Santa match!</h1>
              <p>Matching will appear here once event setup is connected.</p>
            </div>
          )}
        </motion.section>
      </AnimatePresence>
      <footer>
        <div className='footer-icons'>
          <button
            onClick={() => setScreen("welcome")}
            className={screen === "welcome" ? "current" : ""}
          >
            🎅
          </button>
          <button
            onClick={() => setScreen("details")}
            className={
              screen === "details" || screen === "avatar" ? "current" : ""
            }
          >
            🍫
          </button>
          <button
            onClick={() => setScreen("reveal")}
            className={screen === "reveal" ? "current" : ""}
          >
            🎁
          </button>
        </div>
        <div className='footer-credit'>
          <span>✦</span> Made by Dheeraj and Prerna Pvt LTD <span>✦</span>
        </div>
      </footer>
      <AnimatePresence>
        {toast && (
          <motion.div
            className='toast'
            initial={{opacity: 0, y: 12}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: 8}}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
