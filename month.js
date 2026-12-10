// The month grid on the booking page. A day is a 'yyyy-MM-dd' string in the visitor's own time zone.
window.VDMonth = (function () {
  function two(n) { return (n < 10 ? '0' : '') + n; }

  // The day a moment falls on, for the person looking at the page.
  function key(moment) {
    var d = new Date(moment);
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  }

  // Every month from the first open day to the last, as 'yyyy-MM'.
  function months(open) {
    if (!open.length) return [];
    var sorted = open.slice().sort(), last = sorted[sorted.length - 1].slice(0, 7);
    var month = sorted[0].slice(0, 7), all = [month];
    while (month < last) {
      var year = +month.slice(0, 4), number = +month.slice(5);
      month = number === 12 ? (year + 1) + '-01' : year + '-' + two(number + 1);
      all.push(month);
    }
    return all;
  }

  // One entry for each square, Sunday first. The blanks before the 1st are null.
  function cells(month, open, today) {
    var year = +month.slice(0, 4), number = +month.slice(5);
    var blanks = new Date(Date.UTC(year, number - 1, 1)).getUTCDay();
    var length = new Date(Date.UTC(year, number, 0)).getUTCDate();
    var all = [];
    for (var b = 0; b < blanks; b++) all.push(null);
    for (var day = 1; day <= length; day++) {
      var k = month + '-' + two(day);
      all.push({ key: k, day: day, open: open.indexOf(k) >= 0, today: k === today });
    }
    return all;
  }

  // A day or month in words. Noon UTC keeps it on the same date everywhere.
  function say(k, options) {
    var d = new Date((k.length === 7 ? k + '-01' : k) + 'T12:00:00Z');
    options.timeZone = 'UTC';
    return d.toLocaleDateString('en-US', options);
  }

  return { key: key, months: months, cells: cells, say: say };
})();
