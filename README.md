# Mess Meal: আপডেট ও সেটআপ গাইড

## v3 আপডেট (নতুন): ৫টি ধাপ
1. **GitHub:** `Mess_Meal_v3_Update.zip` unzip করে ভেতরের সব ফাইল ও ফোল্ডার **Add file → Upload files** দিয়ে আপলোড করুন, তারপর **Commit changes**। এতে `config.js` নেই, আপনারটা অক্ষত থাকবে।
2. **Supabase:** SQL Editor-এ নতুন query খুলে `supabase/update-v3.sql`-এর পুরো লেখা পেস্ট করে **Run** করুন (একবারই)। "Success" আসার কথা।
3. **Apps Script:** Google Sheet → Extensions → Apps Script খুলুন।
   - `Code.gs`-এর সব মুছে নতুন `google-apps-script/Code.gs` পেস্ট করুন।
   - `Calc.gs`-এর সব মুছে নতুন `calc.js` পেস্ট করুন। Ctrl+S চাপুন।
   - উপর থেকে **setup** বেছে **Run** চাপুন। Gmail পাঠানোর নতুন অনুমতি চাইলে **Allow** দিন।
   - **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**। Web app URL বদলাবে না।
4. **অ্যাপ:** ২–৩ বার বন্ধ করে খুলুন। নিচের মেনু হবে Home, Bazar, Meals, Wallet, More।
5. **শুরুর কাজ:** More → Bills-এ ভাড়া/বিদ্যুৎ/গ্যাস যোগ করুন; More → Bazar duty-তে পালা ঠিক করুন; Wallet-এ বেতন যোগ করুন।

| নতুন ফিচার | কোথায় | কে ব্যবহার করবে |
|---|---|---|
| My Wallet (আয়-ব্যয়, সীমা, ৬ মাস, PDF/Excel) | Wallet | ম্যানেজার; অন্যরা Manage → Login access-এ "Wallet" টিক দিলে। ম্যানেজার সবারটা দেখতে পারেন (শুধু দেখা) |
| লেনদেন মেটানো | More → Settle up (Home থেকেও) | সবাই দেখবে; ম্যানেজার "Mark paid" দেবেন |
| মিল অফ | Meals → Meal off | প্রত্যেকে নিজের জন্য (লগইন সদস্যের সাথে লিংক থাকতে হবে); Editor ও ম্যানেজার সবার জন্য |
| বাজারের পালা | More → Bazar duty | Editor ও ম্যানেজার ঠিক করবেন; সবাই দেখবে |
| বাজারের তালিকা | More → Shopping list | সবাই যোগ করবে ও টিক দেবে |
| নোটিশ | More → Notices; Home-এর উপরে দেখায় | ম্যানেজার লেখেন |
| বিল | More → Bills | ম্যানেজার; ৩ দিন আগে থেকে অ্যাপে আর সকাল ৮টায় ইমেইলে মনে করিয়ে দেয় |
| মাসিক তুলনা | More → Trends | সবাই |
| এন্ট্রির ইতিহাস | More → Activity | সবাই দেখবে, কেউ মুছতে পারবে না |
| ডেটাবেসের ব্যবহার | More → Storage (Manage-এও) | শুধু ম্যানেজার |

**জেনে রাখুন**
- **Wallet:** ডেটা মেসের Google Sheet-এ যায় না। ব্যাকআপ নিতে Wallet-এর PDF/Excel বোতাম ব্যবহার করুন।
- **Storage:** দেখানো সংখ্যা পুরো ডেটাবেসের, এতে Supabase-এর নিজস্ব কয়েক MB আছে। ফ্রি প্ল্যানের সীমা 500 MB। সাধারণ মেসে কয়েক বছরেও কয়েক MB-র বেশি হওয়ার কথা নয়।
- **Activity log:** ১ বছরের বেশি পুরনো রেকর্ড নিজে থেকে মুছে যায়।
- **ইমেইল রিমাইন্ডার:** শুধু সেদিন আসে যেদিন বিল ৩ দিনের মধ্যে বা পার হয়ে গেছে, অথবা আজকের বাজারের পালা ঠিক করা আছে। বিলে "Mark paid" দিলে বন্ধ হয়।
- **Google Sheet রিপোর্ট:** চূড়ান্ত হিসাবে "Settled" কলাম যোগ হয়েছে।

---

# v2 গাইড (আগের ধাপ, রেফারেন্সের জন্য)

## ১. GitHub-এ আপডেট (৫ মিনিট)
1. `Mess_Meal_v2_Update.zip` unzip করুন। ভেতরে `config.js` **নেই**, আপনার আগের key-ওয়ালা `config.js` অক্ষত থাকবে।
2. `https://github.com/Saifulah50/Mess-Meal-Calculation` খুলুন, তারপর **Add file → Upload files**।
3. unzip করা ফোল্ডারের **ভেতরের সব ফাইল ও ফোল্ডার** (`icons`, `supabase`, `google-apps-script` সহ) টেনে দিন, তারপর **Commit changes**।
4. **Actions**-এ সবুজ ✅ আসা পর্যন্ত অপেক্ষা করুন।

## ২. Supabase-এ ছোট আপডেট (একবারই)
1. `https://supabase.com/dashboard/project/ghrcrsycgohfbtcuelfc/sql/new` খুলুন।
2. `supabase/update-v2.sql`-এর পুরো লেখা পেস্ট করে **Run** চাপুন।
3. **Success** দেখালে কাজ শেষ। `setup.sql` আবার চালাবেন না।

## ৩. অ্যাপ খুলে মিলিয়ে নিন
- অ্যাপ বন্ধ করে আবার খুলুন। পুরনো ডিজাইন দেখালে আরেকবার বন্ধ করে খুলুন (ফোন নতুন ফাইল পেছনে নামিয়ে নেয়)।
- **Manage → Login access**-এ প্রতিটি লগইনের পাশে তার **সদস্যের নাম** বেছে দিন (নিজেরটাও)। তাহলেই "My balance" দেখা যাবে।
- ৩ ডট মেনু (⋮): My profile, Download PDF, Backup, Theme, Log out।

## ৪. মোবাইলে আসল অ্যাপের মতো ইনস্টল (Chrome চিহ্ন ছাড়া)
আইকনে ছোট Chrome চিহ্ন থাকলে সেটা শুধু **শর্টকাট**, আসল ইনস্টল নয়।
1. পুরনো **Mess Meal** আইকন লম্বা চেপে **Remove / Uninstall** করুন।
2. Chrome-এ লিংক খুলুন, অ্যাপ পুরো লোড হওয়া পর্যন্ত ১০–১৫ সেকেন্ড অপেক্ষা করুন।
3. ⋮ মেনু → **Install app** চাপুন। **"Add to Home screen" → "Create shortcut" চাপবেন না।**
4. Install চাপার পর ফোন ২০–৬০ সেকেন্ড সময় নেয়, তারপর Chrome চিহ্ন ছাড়া আইকন আসে।
5. Chrome-কে ফোনের ডিফল্ট ব্রাউজার রাখুন; Play Store-এ Chrome ও Google Play services আপডেট রাখুন।

## ৫. Google Sheet লাইভ আপডেট ও Drive ব্যাকআপ (একবারের সেটআপ, ~১৫ মিনিট)
**ক. "Sheet Sync" লগইন বানান**
1. অ্যাপে **Log out** করে **Create a new account** চাপুন। নাম `Sheet Sync`, ইমেইল `si464247+sync@gmail.com`, শক্ত নতুন password দিন।
2. আবার নিজের অ্যাকাউন্টে ঢুকে **Manage → Login access**-এ `Sheet Sync`-কে **Viewer** দিন। কোনো সদস্যের সাথে লিংক করবেন না।

**খ. Apps Script বসান**
1. আপনার **Meal Calculation** Google Sheet খুলুন, তারপর **Extensions → Apps Script**।
2. বাম পাশে `Code.gs` খুলে ভেতরের সব মুছে দিন, `google-apps-script/Code.gs`-এর পুরো লেখা পেস্ট করুন।
3. বাম পাশে **+ → Script** চাপুন, নাম দিন `Calc`। ভেতরের সব মুছে **`calc.js`**-এর পুরো লেখা পেস্ট করুন। **Ctrl+S** চাপুন।
4. বাম পাশে ⚙️ **Project Settings** খুলুন:
   - **Time zone**: `(GMT+06:00) Dhaka`
   - নিচে **Script properties → Add script property** দিয়ে ৪টি যোগ করুন:

| Property | Value |
|---|---|
| `SUPABASE_URL` | `https://ghrcrsycgohfbtcuelfc.supabase.co` |
| `SUPABASE_KEY` | আপনার **publishable** key (যেটা `config.js`-এ আছে) |
| `BOT_EMAIL` | `si464247+sync@gmail.com` |
| `BOT_PASSWORD` | Sheet Sync-এর password |

5. **Save script properties**। এডিটরে ফিরে উপরের ফাংশন তালিকা থেকে **`setup`** বেছে **Run** চাপুন।
6. অনুমতি চাইলে: **Review permissions → আপনার Google অ্যাকাউন্ট → Advanced → Go to (unsafe) → Allow**। (নিজের বানানো script, তাই Google এই সতর্কতা দেখায়।)
7. **Execution log**-এ `Setup OK` এলে Sheet-এ **App December 2026** ট্যাব দেখবেন।

**গ. Web app চালু করুন**
1. **Deploy → New deployment** → ⚙️ থেকে **Web app** বাছুন।
2. **Execute as: Me**, **Who has access: Anyone** → **Deploy**।
3. যে **Web app URL** (শেষে `/exec`) দেখাবে সেটা কপি করুন।
4. GitHub-এ `config.js` খুলে ✏️ চাপুন, `SUPABASE_ANON_KEY` লাইনের পরে নিচের লাইন যোগ করুন (আগের লাইনের শেষে কমা `,` আছে কিনা দেখুন):
   `SHEET_SYNC_URL: "https://script.google.com/macros/s/.../exec"`
5. **Commit changes**। কয়েক মিনিট পর **Manage**-এ "Google Sheet + Drive: **Connected**" দেখাবে।

**যা হবে**
- অ্যাপে এন্ট্রি দেওয়ার কয়েক সেকেন্ডের মধ্যে Sheet-এর "App [মাস]" ট্যাব আপডেট হবে; বাড়তি নিরাপত্তায় প্রতি ১৫ মিনিটেও। আপনার পুরনো ট্যাবে হাত দেবে না। App ট্যাবে হাতে কিছু লিখলে পরের আপডেটে মুছে যাবে।
- **Backup now**: ডিভাইসে Excel + PDF নামবে, আর Drive-এর **Mess Meal Backups** ফোল্ডারেও সেভ হবে।
- **অটো ব্যাকআপ**: মাসের শেষ দিন (২৮/২৯/৩০/৩১) রাত ১১টা থেকে ১২টার মধ্যে। মাস **Close** করলেও একবার। কোনো কারণে বাদ গেলে পরের রাতে আবার চেষ্টা করবে।
- পিসিতেও অটো ফাইল চাইলে **Google Drive for desktop** ইনস্টল করুন। ফোল্ডারটি নিজে থেকে পিসিতে চলে আসবে।
- পরে `Code.gs` বদলালে: **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**। URL একই থাকবে।

## ৬. হিসাবের ফর্মুলা বদলানো
`calc.js`-এ `FORMULA 1–4` লাইন (মিল রেট, জনপ্রতি খরচ, মিল খরচ, চূড়ান্ত)। বদলালে **একই লেখা Apps Script-এর `Calc` ফাইলেও** বসিয়ে Deploy → New version করুন, তাহলে অ্যাপ ও Sheet একই হিসাব দেখাবে। আগে সব মাসের ব্যাকআপ নিয়ে রাখুন, কারণ ফর্মুলা বদলালে পুরনো মাসের দেখানো হিসাবও বদলাবে।

## ৭. নিরাপত্তা
- অনুমতি (No access / Viewer / Editor / Manager) শুধু ম্যানেজার দেন; কেউ নিজের অনুমতি বাড়াতে পারে না। এটা ডেটাবেসেই আটকানো।
- অন্যদের ইমেইল শুধু ম্যানেজার দেখেন; সবাই নাম ও ছবি দেখে।
- Log out করলে ফোনে জমা হিসাব মুছে যায়।
- `secret` / `service_role` key কোথাও দেবেন না। Sheet অন্যদের **Editor** হিসেবে শেয়ার করা থাকলে তারা Script properties দেখতে পারবে; তাই Sheet Sync-কে শুধু **Viewer** রাখুন।

## ৮. সমস্যা হলে
| সমস্যা | সমাধান |
|---|---|
| পুরনো ডিজাইন দেখাচ্ছে | অ্যাপ ২ বার বন্ধ করে খুলুন; ব্রাউজারে Ctrl+F5 |
| My balance আসছে না | Manage → Login access-এ লগইনকে সদস্যের নামের সাথে লিংক করুন |
| "column ... does not exist" / ছবি সেভ হচ্ছে না | `update-v2.sql` চালানো হয়নি |
| This member is already linked | একজন সদস্য শুধু একটি লগইনের সাথে লিংক হয় |
| Current password is wrong | আগের password ঠিকমতো লিখুন |
| setup: "Sheet Sync login sees no data" | Sheet Sync-কে Viewer দিন |
| setup: Supabase 400 Invalid login | BOT_EMAIL / BOT_PASSWORD মিলিয়ে দেখুন |
| Google script did not answer | Deploy-এর সময় Who has access: **Anyone** দিন; URL `/exec` দিয়ে শেষ |
| Manage-এ "Not set up" | `config.js`-এ `SHEET_SYNC_URL` বসেনি বা কমা ভুল |
| আইকনে Chrome চিহ্ন | ধাপ ৪ অনুযায়ী মুছে **Install app** দিয়ে আবার ইনস্টল করুন |
| "relation ... does not exist" / Wallet বা Bills খুলছে না | `update-v3.sql` চালানো হয়নি |
| ইমেইল আসছে না | Apps Script-এ setup আবার Run করে Gmail অনুমতি দিন; Executions-এ `morning` দেখুন |
| মিল অফ দিতে পারছি না | Manage → Login access-এ আপনার লগইন সদস্যের নামের সাথে লিংক করা নেই, অথবা মাস Close করা |
| অনেকদিন পর কাজ করছে না | ফ্রি Supabase ১ সপ্তাহ অব্যবহৃত থাকলে pause হয়; Dashboard থেকে Resume করুন |
