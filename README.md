# Mess Meal: সেটআপ ও ব্যবহার গাইড

PWA (HTML/CSS/JS) + Supabase + GitHub Pages। হিসাব শুরু ডিসেম্বর ২০২৬ থেকে।

## ক. Supabase সেটআপ
1. supabase.com-এ লগইন করে **New project** খুলুন। Database password লিখে রাখুন।
2. বাম মেনুর **SQL Editor > New query**-তে `supabase/setup.sql`-এর পুরো লেখা পেস্ট করে **Run** চাপুন (একবারই)।
3. **Authentication**-এর Sign In / Providers > Email অংশে **Confirm email বন্ধ** করে Save করুন। (ম্যানেজার অনুমোদন না দিলে নতুন কেউ কোনো ডেটা দেখতে পারে না।)
4. **Project Settings > API / API Keys** থেকে **Project URL** এবং **anon** বা **publishable** key কপি করুন।
   `service_role` বা `secret` key কখনো অ্যাপে বা GitHub-এ দেবেন না।

## খ. GitHub-এ আপলোড
1. zip ফাইলটি unzip করুন।
2. github.com > **New repository** > নাম `mess-meal` > **Public** > Create।
3. **uploading an existing file** লিংকে ক্লিক করে ফোল্ডারের **ভেতরের** সব ফাইল ও ফোল্ডার (`icons`, `supabase` সহ) টেনে দিন > **Commit changes**।
4. `config.js` খুলে পেন্সিল আইকনে ক্লিক করুন, URL ও key উদ্ধৃতি চিহ্নের ভেতরে বসান > **Commit changes**।
5. **Settings > Pages** > Source: **Deploy from a branch** > Branch: `main`, ফোল্ডার `/ (root)` > **Save**।
6. কয়েক মিনিট পর ঐ পেজেই লিংক দেখাবে: `https://আপনার-ইউজারনেম.github.io/mess-meal/`

আপনার Excel ফাইল GitHub-এ আপলোড করবেন না।

## গ. প্রথমবার চালু
1. লিংক খুলে **Create a new account** দিয়ে নিজের অ্যাকাউন্ট করুন। "Waiting for approval" দেখাবে।
2. Supabase **SQL Editor**-এ `supabase/make-manager.sql` পেস্ট করুন, নিজের ইমেইল (ছোট হাতের অক্ষরে) বসিয়ে **Run** করুন।
3. অ্যাপে **Check again** চাপুন। এখন আপনি Manager।
4. **Settings > Mess members**-এ সবার নাম যোগ করুন।
5. **Settings > Create December 2026** চাপুন।
6. **Costs** ট্যাবে বাসা ভাড়া, বিল ইত্যাদির টাকা মিলিয়ে নিন।
7. অন্যরা অ্যাকাউন্ট করলে **Settings > Login access**-এ অনুমতি দিন।

| Role | কী পারে |
|---|---|
| No access | কিছুই দেখে না |
| Viewer | সবার হিসাব দেখে ও PDF নামায় |
| Editor | উপরের সব + বাজার ও মিল যোগ, এডিট, ডিলিট |
| Manager | সব কিছু |

## ঘ. প্রতিদিন ও মাস শেষে
- **Bazar:** কার নামে, তারিখ (ক্যালেন্ডার), টাকা > Save। মোবাইলে Edit/Delete দেখতে টেবিল বামে টানুন।
- **Meals:** তারিখ বেছে সবার মিল লিখে **Save meals**। পুরনো তারিখে ক্লিক করলে সেটি এডিট হবে।
- **মাস শেষে:** হিসাব মিলিয়ে **Download PDF** > **Close month** > **Create (পরের মাস)**। সদস্য ও খরচ আগের মাস থেকে কপি হবে; কোনো বকেয়া টানা হয় না।
- ইন্টারনেট না থাকলে বাজার ও মিল ফোনে জমা থাকে; নেট এলে অ্যাপ খোলা থাকলে বা পরেরবার খুললে sync হয়। অন্য সেটিংস অফলাইনে বদলানো যায় না।

## ঙ. মোবাইলে ইনস্টল
- Android: Chrome-এ লিংক খুলে ⋮ > **Install app** বা **Add to Home screen**।
- iPhone: Safari > Share > **Add to Home Screen**।
- APK চাইলে: pwabuilder.com-এ লিংক দিন > **Package for stores > Android**। signing key ফাইল যত্নে রাখুন।

## চ. হিসাবের ফর্মুলা বদলানো (`calc.js`)

| চিহ্ন | বর্তমান লাইন | অর্থ |
|---|---|---|
| FORMULA 1 | `totalBazar / totalMeals` | মিল রেট |
| FORMULA 2 | `totalOther / n` | জনপ্রতি অন্যান্য খরচ |
| FORMULA 3 | `meals * mealRate` | নিজের মিল খরচ |
| FORMULA 4 | `mealCost + otherShare - bazar` | চূড়ান্ত (+ দেবে, − পাবে) |

**উদাহরণ (শুধু উদাহরণ):** প্রতি মিলে ২ টাকা অতিরিক্ত ধরতে FORMULA 3 হবে `const mealCost = meals * (mealRate + 2);`
এতে সবার যোগফল অন্যান্য খরচের সমান থাকবে না।

পদ্ধতি:
1. আগে খোলা ও পুরনো মাসগুলোর PDF নামিয়ে রাখুন। **ফর্মুলা বদলালে Close করা মাসের দেখানো হিসাবও নতুন ফর্মুলায় বদলে যাবে।** (এন্ট্রি বদলায় না।)
2. GitHub-এ `calc.js` > পেন্সিল > লাইন বদলান > **Commit changes**।
3. কয়েক মিনিট পর অ্যাপ refresh করে একটি মাসের হিসাব হাতে মিলিয়ে দেখুন।
4. ভুল হলে: `calc.js` > **History** > আগের ভার্সন খুলে লেখা কপি করে আবার বসান।

খরচের টাকা, খরচের খাত ও সদস্য বদলাতে কোড লাগে না, অ্যাপ থেকেই হয়।

## ছ. সমস্যা হলে

| সমস্যা | সমাধান |
|---|---|
| DEMO লেখা দেখাচ্ছে | `config.js`-এ URL/key বসেনি, বা কয়েক মিনিট অপেক্ষা করে refresh করুন |
| Invalid API key | key আবার কপি করুন |
| Email not confirmed | Confirm email বন্ধ করুন; আগের অ্যাকাউন্টটি Authentication > Users থেকে মুছে আবার sign up করুন |
| Waiting for approval | ম্যানেজার অনুমতি দেননি; নিজের হলে ধাপ গ-২ |
| relation does not exist | `setup.sql` চালানো হয়নি |
| Pages-এ 404 | `index.html` repo-র মূল জায়গায় আছে কিনা দেখুন |
| অনেকদিন পর কাজ করছে না | ফ্রি Supabase প্রজেক্ট ১ সপ্তাহ অব্যবহৃত থাকলে pause হয়; Dashboard থেকে Resume করুন |
| পরিবর্তন দেখা যাচ্ছে না | কয়েক মিনিট পর অ্যাপ বন্ধ করে খুলুন |
