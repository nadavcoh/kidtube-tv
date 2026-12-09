// Fake library for desktop testing: open index.html?demo=1 (or ?demo=pair for the pairing screen).
window.DEMO_ROWS = function () {
  var colors = ["#ff6b6b", "#ffd93d", "#6bcb77", "#4d96ff", "#c77dff", "#ff9f1c"];
  var n = 0;
  function vid(title) {
    var c = colors[n % colors.length];
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270"><rect width="480" height="270" fill="' + c +
      '"/><circle cx="240" cy="135" r="52" fill="#fff" opacity=".85"/><path d="M225 105l50 30-50 30z" fill="' + c + '"/></svg>';
    n++;
    return { id: "d" + n, youtube_video_id: "demo" + n, title: title, thumbnail_url: "data:image/svg+xml;utf8," + encodeURIComponent(svg) };
  }
  function row(title, titles) { return { title: title, videos: titles.map(vid) }; }
  return [
    row("נוספו לאחרונה", ["הפיל שאהב לרקוד", "שיר הבוקר", "חיות בחווה", "לומדים צבעים", "המסע של הדג הקטן", "מכונית הכיבוי"]),
    row("נבחרו במיוחד בשבילך", ["הדוב והדבש", "ספירה עד עשר", "ירח וכוכבים", "הצפרדע הקופצת"]),
    row("ערוץ הצעצועים", ["בונים מגדל", "הרכבת הגדולה", "צבעים וצורות", "משחק החבאים", "הענן הקטן"]),
    row("שירי ילדים", ["הגשם יורד", "עוגה לכבוד יום הולדת", "אבא שלי", "נחש קטן"]),
  ];
};
