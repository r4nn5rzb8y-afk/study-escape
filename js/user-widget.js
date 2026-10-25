/**
 * user-widget.js
 * Inject user avatar + dropdown vào nav trên mọi trang.
 * Gọi: <script type="module" src="js/user-widget.js"></script>
 */

const uid   = sessionStorage.getItem('userUID');
const name  = sessionStorage.getItem('userName')  || 'Khách';
const photo = sessionStorage.getItem('userPhoto') || '';
const isGuest = !uid || uid === 'guest';

// Styles (inject once)
const style = document.createElement('style');
style.textContent = `
  .user-widget { position:relative; }
  .user-btn {
    display:flex; align-items:center; gap:.5rem;
    background:rgba(99,102,241,.12); border:1.5px solid rgba(99,102,241,.25);
    border-radius:999px; padding:.3rem .75rem .3rem .35rem;
    cursor:pointer; transition:all .2s; font-family:inherit;
    color:var(--light); font-size:.8rem; font-weight:600;
  }
  .user-btn:hover { background:rgba(99,102,241,.22); }
  .user-btn-avatar {
    width:26px; height:26px; border-radius:50%;
    background:var(--indigo); color:#fff;
    display:flex; align-items:center; justify-content:center;
    font-size:.75rem; font-weight:700; overflow:hidden; flex-shrink:0;
  }
  .user-btn-avatar img { width:100%; height:100%; object-fit:cover; }
  .user-dropdown {
    position:absolute; top:calc(100% + 8px); right:0;
    background:var(--navy2); border:1px solid rgba(99,102,241,.2);
    border-radius:14px; padding:.6rem;
    min-width:220px; z-index:200;
    box-shadow:0 8px 32px rgba(0,0,0,.4);
    opacity:0; pointer-events:none; transform:translateY(-8px);
    transition:all .2s cubic-bezier(.4,0,.2,1);
  }
  .user-dropdown.open { opacity:1; pointer-events:all; transform:translateY(0); }
  .ud-header {
    padding:.5rem .6rem .75rem; border-bottom:1px solid rgba(99,102,241,.1); margin-bottom:.4rem;
  }
  .ud-name  { font-size:.88rem; font-weight:700; }
  .ud-email { font-size:.72rem; color:var(--gray); margin-top:2px; }
  .ud-item {
    display:flex; align-items:center; gap:.6rem;
    padding:.5rem .6rem; border-radius:9px; cursor:pointer;
    font-size:.82rem; color:var(--gray2); transition:background .15s;
    text-decoration:none; border:none; background:none; width:100%; font-family:inherit;
  }
  .ud-item:hover { background:rgba(99,102,241,.1); color:var(--light); }
  .ud-item.danger:hover { background:rgba(239,68,68,.1); color:var(--danger); }
  .ud-sep { height:1px; background:rgba(99,102,241,.1); margin:.3rem 0; }
  .ud-saved { font-size:.7rem; color:var(--success); padding:.3rem .6rem; }
`;
document.head.appendChild(style);

// Build widget
function buildWidget() {
  const wrap = document.createElement('div');
  wrap.className = 'user-widget';

  const btn = document.createElement('button');
  btn.className = 'user-btn';
  btn.setAttribute('aria-label', 'Tài khoản người dùng');

  const av = document.createElement('div');
  av.className = 'user-btn-avatar';
  if (photo) {
    const img = document.createElement('img');
    img.src = photo; img.alt = name;
    av.appendChild(img);
  } else {
    av.textContent = name.charAt(0).toUpperCase();
  }

  btn.appendChild(av);
  btn.appendChild(document.createTextNode(name.split(' ').slice(-1)[0]));

  // Dropdown
  const dd = document.createElement('div');
  dd.className = 'user-dropdown';

  if (!isGuest) {
    dd.innerHTML = `
      <div class="ud-header">
        <div class="ud-name">${name}</div>
        <div class="ud-email">${sessionStorage.getItem('userEmail')||''}</div>
      </div>
      <div class="ud-saved">💾 Tiến độ tự động lưu</div>
      <div class="ud-sep"></div>
      <a href="auth.html" class="ud-item">👤 Trang tài khoản</a>
      <div class="ud-sep"></div>
      <button class="ud-item danger" onclick="window._udSignOut && window._udSignOut()">Đăng xuất</button>`;
  } else {
    dd.innerHTML = `
      <div class="ud-header">
        <div class="ud-name">Chế độ khách</div>
        <div class="ud-email">Tiến độ không được lưu</div>
      </div>
      <div class="ud-sep"></div>
      <a href="auth.html" class="ud-item">🔑 Đăng nhập để lưu tiến độ</a>`;
  }

  wrap.appendChild(btn);
  wrap.appendChild(dd);

  btn.addEventListener('click', e => {
    e.stopPropagation();
    dd.classList.toggle('open');
  });
  document.addEventListener('click', () => dd.classList.remove('open'));

  return wrap;
}

// Inject into nav
document.addEventListener('DOMContentLoaded', () => {
  const nav = document.querySelector('.nav');
  if (!nav) return;

  // Find the last child (usually a button/link) and insert before it
  const widget = buildWidget();
  const lastChild = nav.lastElementChild;
  if (lastChild) {
    nav.insertBefore(widget, lastChild);
  } else {
    nav.appendChild(widget);
  }

  // Sign out handler
  window._udSignOut = () => {
    sessionStorage.removeItem('userUID');
    sessionStorage.removeItem('userName');
    sessionStorage.removeItem('userEmail');
    sessionStorage.removeItem('userPhoto');
    window.location.href = 'auth.html';
  };
});
