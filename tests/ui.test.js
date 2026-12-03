import test from 'node:test';
import assert from 'node:assert/strict';
import { stars } from '../src/components/ui.js';
import { icon, ICON_NAMES } from '../src/components/icons.js';
import { friendlyError } from '../src/lib/toast.js';

test('étoiles : libellé accessible exact et 5 étoiles', () => {
  const out = stars(4.5, 14).toString();
  assert.match(out, /aria-label="4\.5 sur 5"/);
  assert.equal((out.match(/<svg/g) || []).length, 5);
  assert.match(stars(3).toString(), /aria-label="3 sur 5"/);
  assert.match(stars(null).toString(), /aria-label="0 sur 5"/);
});

test('icônes : celles du code et des pages d\'accueil existent', () => {
  for (const name of ['mapPin', 'arrowRight', 'shieldCheck', 'checkBadge', 'heart', 'flag', 'search']) {
    assert.ok(ICON_NAMES.includes(name), `icône manquante : ${name}`);
  }
  assert.match(icon('mapPin').toString(), /<circle/);
});

test('messages d\'erreur : limites alignées sur la base (10 images)', () => {
  assert.match(friendlyError(new Error('gallery_limit_reached')), /10 images/);
  assert.match(friendlyError(new Error('Invalid login credentials')), /incorrect/);
});
