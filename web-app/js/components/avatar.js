/** Profile photo avatar: image if present, initials fallback. */
import { escapeHtml, getInitials } from '../utils/format.js?v=20261224b';
import { authStore } from '../store/authStore.js?v=20261224b';
import { showToast } from './ui.js?v=20261224b';

export function avatarUrl(user) {
  return user?.avatarUrl || user?.photoURL || '';
}
export function avatarHtml(user, cls = '') {
  const url = avatarUrl(user);
  const initial = escapeHtml(getInitials(user?.name || user?.email || '?') || '?');
  if (url) return `<span class="${cls} lv-avatar-img" aria-hidden="true"><img src="${escapeHtml(url)}" alt="" width="40" height="40" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.parentNode.textContent='${initial}'"></span>`;
  return `<span class="${cls}" aria-hidden="true">${initial}</span>`;
}
export function avatarCss() {
  return `.lv-avatar-img{overflow:hidden;padding:0!important}.lv-avatar-img img{width:100%;height:100%;object-fit:cover;display:block;border-radius:50%}
  .lv-photo-row{display:flex;gap:16px;align-items:center;flex-wrap:wrap}.lv-photo-preview{width:84px;height:84px;border-radius:50%;display:grid;place-items:center;font-size:1.8rem;font-weight:800;background:linear-gradient(135deg,var(--brand-gold-highlight,#f5d67b),var(--brand-gold,#d4af37));color:#0B0E16;overflow:hidden;flex:0 0 auto}
  .lv-photo-preview img{width:100%;height:100%;object-fit:cover}`;
}
export function photoUploadHtml(user, btnClass = 'dash-btn gold') {
  return `<style>${avatarCss()}</style><div class="lv-photo-row">
    <div class="lv-photo-preview" data-photo-preview>${avatarUrl(user) ? `<img src="${escapeHtml(avatarUrl(user))}" alt="Profile photo" width="84" height="84" loading="lazy" decoding="async">` : escapeHtml(getInitials(user?.name || '?'))}</div>
    <div><label class="${btnClass}" style="cursor:pointer">Upload photo<input type="file" accept="image/*" data-photo-input hidden></label>
    ${avatarUrl(user) ? '<button type="button" class="dash-btn" data-photo-remove>Remove</button>' : ''}
    <p class="sub" style="margin-top:8px">Square photo works best. It is resized automatically.</p></div></div>`;
}
async function resize(file) {
  const bmp = await createImageBitmap(file).catch(() => null);
  const img = bmp || await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  const size = 256, c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d'), w = img.width, h = img.height, s = Math.min(w, h);
  ctx.drawImage(img, (w - s) / 2, (h - s) / 2, s, s, 0, 0, size, size);
  return c.toDataURL('image/jpeg', 0.85);
}
export function bindPhotoUpload(root, onDone) {
  const input = root.querySelector('[data-photo-input]');
  input?.addEventListener('change', async () => {
    const file = input.files?.[0]; if (!file) return;
    if (!file.type.startsWith('image/')) { showToast('Please choose an image file'); return; }
    try {
      const dataUrl = await resize(file);
      await authStore.setAvatar(dataUrl);
      showToast('Profile photo updated');
      onDone?.();
    } catch { showToast('Could not save photo. Try a smaller image.'); }
  });
  root.querySelector('[data-photo-remove]')?.addEventListener('click', async () => {
    await authStore.setAvatar(''); showToast('Profile photo removed'); onDone?.();
  });
}
