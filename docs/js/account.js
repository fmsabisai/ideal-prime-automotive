// Register, log in and profile.
import { html, $, put, field, input, select, busy, values, showErrors, toast } from './ui.js';
import * as D from './data.js';
import { TOWNS, intlPhone } from './logic.js';
import { render } from './app.js';

const { S } = D;
const next = p => '#/' + (/^[\w/-]+$/.test(p.next || '') ? p.next : 'my-cars');
/** Goes to the page the person wanted, and redraws even if the address is unchanged. */
const leave = p => { const to = next(p); if (location.hash === to) render(); else location.hash = to; };

const profileFields = (v = {}) => html`
  ${field('Your name or dealership', 'name', input('name', v.name, html`autocomplete="name" maxlength="80"`))}
  ${field('Phone number', 'phone', input('phone', v.phone, html`type="tel" autocomplete="tel" maxlength="25" placeholder="081 234 5678"`), { hint: 'Buyers will see this on your adverts.' })}
  ${field('WhatsApp number, if different', 'whatsapp', input('whatsapp', v.whatsapp, html`type="tel" maxlength="25"`))}
  ${field('Town', 'town', select('town', TOWNS, v.town, 'Choose a town'))}
  ${field('You are a', 'sellerType', select('sellerType', ['Private seller', 'Dealer'], v.sellerType || 'Private seller'))}`;
const checkProfile = v => ({
  ...(!v.name && { name: 'Enter your name.' }), ...(!intlPhone(v.phone) && { phone: 'Enter a phone number, for example 081 234 5678.' }),
  ...(v.whatsapp && !intlPhone(v.whatsapp) && { whatsapp: 'This number does not look right.' }), ...(!v.town && { town: 'Choose your town.' }),
});

export function login(el, _, params) {
  if (S.user) { leave(params); return; }
  const isNew = params.new === '1', other = new URLSearchParams({ ...(params.next && { next: params.next }), ...(!isNew && { new: '1' }) });
  put(el, html`<div class="wrap narrow"><h1>${isNew ? 'Create your account' : 'Log in'}</h1>
    <p>${isNew ? 'Already have an account?' : 'New here?'} <a href="#/login?${other}">${isNew ? 'Log in' : 'Create an account'}</a></p>
    <button class="btn quiet full" id="google">Continue with Google</button><p class="or">or use your email</p>
    <form novalidate>${field('Email', 'email', input('email', '', html`type="email" autocomplete="email"`))}
      ${field('Password', 'password', input('password', '', html`type="password" autocomplete="${isNew ? 'new-password' : 'current-password'}"`), { hint: isNew && 'At least 6 characters.' })}
      ${isNew && profileFields()}<button class="btn full">${isNew ? 'Create account' : 'Log in'}</button>
      ${!isNew && html`<button type="button" class="link" id="forgot">Forgot your password?</button>`}</form></div>`);
  const f = $('form', el);
  f.onsubmit = e => {
    e.preventDefault(); const v = values(f);
    v.password = f.password.value; // spaces can be part of a password
    if (!showErrors(f, { ...(!/^\S+@\S+\.\S+$/.test(v.email) && { email: 'Enter your email address.' }), ...(v.password.length < 6 && { password: 'Enter your password, at least 6 characters.' }), ...(isNew && checkProfile(v)) })) return;
    busy(e.submitter || $('form .btn', el), isNew ? 'Creating account…' : 'Logging in…', async () => {
      if (isNew) { await D.register(v.email, v.password, v); toast('Account created. Now add your car.'); leave(params); }
      else await D.login(v.email, v.password); // the account listener redraws this page, which then moves on
    });
  };
  $('#google', el).onclick = e => busy(e.currentTarget, 'Opening Google…', () => D.loginGoogle());
  const forgot = $('#forgot', el);
  if (forgot) forgot.onclick = () => {
    const email = f.email.value.trim();
    if (showErrors(f, email ? {} : { email: 'Enter your email first, then press “Forgot your password?”.' }))
      busy(forgot, 'Sending…', async () => { await D.resetPassword(email); toast('If that email has an account, a reset link is on its way.'); });
  };
  return isNew ? 'Create your account' : 'Log in';
}

export function profile(el, _, params) {
  const first = !S.profile;
  put(el, html`<div class="wrap narrow"><h1>${first ? 'Finish your account' : 'Your account'}</h1><p>${S.user.email}</p>
    <form novalidate>${profileFields(S.profile || { name: S.user.displayName })}<button class="btn full">Save</button></form>
    ${!first && html`<p class="meta">Changes here apply to new adverts. To change the number on an existing advert, edit that advert.</p>`}
    <p><button class="btn quiet" id="out">Log out</button></p>
    <details class="danger"><summary>Delete my account</summary><p>This removes your login, your details and all your adverts with their photos. Any paid time left is lost. It cannot be undone. We keep payment records for our accounts.</p>
      <form id="del" novalidate>${D.hasPassword() ? field('Your password', 'password', input('password', '', html`type="password" autocomplete="current-password"`)) : html`<p>Google will ask you to confirm it is you.</p>`}
      <button class="btn full">Delete my account for good</button></form></details></div>`);
  const f = $('form', el);
  f.onsubmit = e => {
    e.preventDefault(); const v = values(f);
    if (showErrors(f, checkProfile(v))) busy($('form .btn', el), 'Saving…', async () => { await D.saveProfile(v); toast('Saved.'); if (first) leave(params); });
  };
  const del = $('#del', el);
  del.onsubmit = e => {
    e.preventDefault(); const pw = del.password?.value;
    if (showErrors(del, D.hasPassword() && !pw ? { password: 'Enter your password.' } : {})) busy($('.btn', del), 'Deleting…', async () => { await D.deleteAccount(pw); location.hash = '#/'; toast('Your account has been deleted.'); });
  };
  $('#out', el).onclick = async () => { location.hash = '#/'; await D.logout(); };
  return 'Your account';
}
