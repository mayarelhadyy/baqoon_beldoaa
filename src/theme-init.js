// Apply the saved theme before the stylesheet paints, including offline launches.
try {
  const state=JSON.parse(localStorage.getItem('baqoon:v1')||'{}');
  if(state.theme==='blue')document.documentElement.dataset.theme='blue';
} catch { /* The primary theme remains available without browser storage. */ }
