'use strict';
// The guide page: applies the look the student chose and shows the version.
(() => {
  let look = 'A'; try{ look = localStorage.getItem('eePractice.look') || 'A'; }catch(_){}
  if(/^[AHB]$/.test(look)) document.body.dataset.theme = look;
  document.getElementById('gfoot').textContent = 'EE Exit Exam Practice · Guide · Version ' + VERSION;
})();
