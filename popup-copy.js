"use strict";

globalThis.TikTokFilterCopy = {
  en: {
    name: "English",
    direction: "ltr",
    title: "TikTok Filter",
    summary: "Hide posts and accounts on TikTok web.",
    languageLabel: "Language",
    filtering: "Feed filtering",
    on: "On",
    off: "Off",
    rules: "Filter rules",
    import: "Import",
    export: "Export",
    save: "Save changes",
    unsaved: "Unsaved changes.",
    saving: "Saving changes.",
    saved: "Changes saved.",
    loadedBackup: "Backup loaded. Save changes to apply it.",
    exported: "Rules exported.",
    largeImport: "Choose a backup under 1 MB.",
    largeExport: "Use a rule list under 1 MB to export.",
    invalidJson: "This file is not valid JSON.",
    invalidBackupFormat: "Choose a TikTok Filter JSON backup.",
    invalidBackupSettings: "This backup is missing settings or rule lists.",
    invalidRule: "Check the entry in {list}.",
    loadError: "Could not load settings. Reopen the extension to retry.",
    saveError: "Could not save settings. Try saving again.",
    importError: "Could not read the backup. Try importing it again.",
    exportError: "Could not export rules. Try exporting again.",
    languageError: "Could not remember the language. Try switching again.",
    lists: {
      keywords: {
        label: "Keywords",
        example: "game ending\nfinal boss",
        hint: "One word or phrase per line. Matches captions and available titles."
      },
      hashtags: {
        label: "Hashtags",
        example: "#spoileralert",
        hint: "One exact hashtag per line."
      },
      accounts: {
        label: "Accounts",
        example: "@example_creator",
        hint: "One handle or profile URL per line."
      },
      videos: {
        label: "Post IDs",
        example: "7123456789012345678",
        hint: "One post ID or full TikTok post URL per line."
      }
    }
  },
  ar: {
    name: "العربية",
    direction: "rtl",
    title: "فلتر تيك توك",
    summary: "أخفِ المنشورات والحسابات على موقع تيك توك.",
    languageLabel: "اللغة",
    filtering: "فلترة المحتوى",
    on: "مفعّلة",
    off: "متوقفة",
    rules: "قواعد الفلترة",
    import: "استيراد",
    export: "تصدير",
    save: "حفظ التغييرات",
    unsaved: "لديك تغييرات غير محفوظة.",
    saving: "جارٍ حفظ التغييرات.",
    saved: "تم حفظ التغييرات.",
    loadedBackup: "تم تحميل النسخة الاحتياطية. احفظ التغييرات لتطبيقها.",
    exported: "تم تصدير القواعد.",
    largeImport: "اختر نسخة احتياطية يقل حجمها عن ١ ميغابايت.",
    largeExport: "لتصدير القواعد، قلّل حجم القائمة إلى أقل من ١ ميغابايت.",
    invalidJson: "تعذّر قراءة الملف بتنسيق JSON.",
    invalidBackupFormat: "اختر ملف JSON لنسخة احتياطية من فلتر تيك توك.",
    invalidBackupSettings: "النسخة الاحتياطية تفتقد إلى الإعدادات أو بعض قوائم القواعد.",
    invalidRule: "تحقّق من الإدخال في قائمة «{list}».",
    loadError: "تعذّر تحميل الإعدادات. أعد فتح الإضافة للمحاولة مرة أخرى.",
    saveError: "تعذّر حفظ الإعدادات. حاول الحفظ مرة أخرى.",
    importError: "تعذّرت قراءة النسخة الاحتياطية. حاول استيرادها مرة أخرى.",
    exportError: "تعذّر تصدير القواعد. حاول التصدير مرة أخرى.",
    languageError: "تعذّر حفظ اللغة المفضّلة. حاول تبديل اللغة مرة أخرى.",
    lists: {
      keywords: {
        label: "الكلمات المفتاحية",
        example: "نهاية اللعبة\nالزعيم الأخير",
        hint: "كلمة أو عبارة واحدة في كل سطر. تُطابق أوصاف المنشورات والعناوين المتاحة."
      },
      hashtags: {
        label: "هاشتاج",
        example: "#حرق_الأحداث",
        hint: "هاشتاج واحد في كل سطر. يطابق الفلتر الهاشتاج كاملًا."
      },
      accounts: {
        label: "الحسابات",
        example: "@example_creator",
        hint: "اسم مستخدم أو رابط ملف شخصي واحد في كل سطر."
      },
      videos: {
        label: "معرّفات المنشورات",
        example: "7123456789012345678",
        hint: "معرّف منشور أو رابط تيك توك كامل للمنشور في كل سطر."
      }
    }
  }
};
