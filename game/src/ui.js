// HUD and overlays: one job — mirror the world into the DOM.
// The canvas draws the game; this file draws the numbers, the log and the
// screens around it. It never simulates anything.

import { SCAN_TIME } from './config.js';
import { surveyedCount, nearestSite, distToHome } from './world.js';
import { drawMinimap } from './render.js';

function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function bar(el, frac, color) {
  el.style.width = `${Math.max(0, Math.min(100, frac * 100))}%`;
  el.style.background = color;
}

export function createUI(world, audio) {
  const $ = (id) => document.getElementById(id);
  const els = {
    fuel: $('fuel-fill'), fuelText: $('fuel-text'),
    hull: $('hull-fill'), hullText: $('hull-text'),
    ore: $('ore-count'), points: $('points-count'),
    survey: $('survey-count'), time: $('time-count'),
    objective: $('objective'), log: $('log-list'),
    toasts: $('toasts'), scanBtn: $('scan-btn'),
    scanProgress: $('scan-progress'), scanFill: $('scan-fill'),
    title: $('screen-title'), pause: $('screen-pause'),
    over: $('screen-over'), win: $('screen-win'),
    overReason: $('over-reason'), overScore: $('over-score'),
    winScore: $('win-score'), winDetail: $('win-detail'),
    minimap: $('minimap'),
  };
  const mapCtx = els.minimap.getContext('2d');
  let lastLogLen = -1;
  let lastStatus = '';

  function showOnly(name) {
    for (const [key, el] of Object.entries({
      title: els.title, pause: els.pause, over: els.over, win: els.win,
    })) {
      el.classList.toggle('hidden', key !== name);
    }
  }

  function renderLog() {
    if (world.log.length === lastLogLen) return;
    lastLogLen = world.log.length;
    els.log.innerHTML = '';
    document.getElementById('log-empty').classList.toggle('hidden', world.log.length > 0);
    for (const entry of world.log.slice(-8)) {
      const li = document.createElement('li');
      li.innerHTML = `<span class="log-time">${fmtTime(entry.t)}</span> ${escapeHtml(entry.text)}`;
      els.log.appendChild(li);
    }
    els.log.scrollTop = els.log.scrollHeight;
  }

  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  return {
    update() {
      bar(els.fuel, world.fuel / 100, world.fuel < 25 ? '#ff6b5e' : '#ffb347');
      els.fuelText.textContent = `${Math.floor(world.fuel)}%`;
      bar(els.hull, world.hull / 100, world.hull < 30 ? '#ff6b5e' : '#5fd68a');
      els.hullText.textContent = `${Math.floor(world.hull)}%`;
      els.ore.textContent = world.ore;
      els.points.textContent = world.points;
      els.survey.textContent = `${surveyedCount(world)} / ${world.sites.length}`;
      els.time.textContent = fmtTime(world.time);

      const left = world.sites.length - surveyedCount(world);
      if (world.status === 'playing') {
        els.objective.textContent = left > 0
          ? `Survey ${left} more site${left === 1 ? '' : 's'} — then return to Meridian Gate`
          : 'Survey complete — return to Meridian Gate to file it';
      }

      // Scan button: enabled only when a scan can start.
      const { site, dist } = nearestSite(world, world.ship.x, world.ship.y);
      const canScan = world.status === 'playing' && site && !site.surveyed && dist <= 260;
      els.scanBtn.disabled = !canScan && !world.scan;
      els.scanBtn.textContent = world.scan ? 'SCANNING…' : canScan ? `SCAN ${site.name}` : 'SCAN';
      if (world.scan) {
        els.scanProgress.classList.remove('hidden');
        els.scanFill.style.width = `${(world.scan.t / SCAN_TIME) * 100}%`;
      } else {
        els.scanProgress.classList.add('hidden');
      }

      // Toasts, newest on top.
      els.toasts.innerHTML = '';
      for (const t of [...world.toasts].reverse()) {
        const div = document.createElement('div');
        div.className = `toast ${t.kind}`;
        div.style.opacity = String(Math.max(0, Math.min(1, (t.life - t.t) / 0.6)));
        div.textContent = t.text;
        els.toasts.appendChild(div);
      }

      renderLog();
      drawMinimap(mapCtx, world, 0, 0, 168, 120);

      // Screens follow the world status.
      if (world.status !== lastStatus) {
        lastStatus = world.status;
        if (world.status === 'title') showOnly('title');
        else if (world.status === 'paused') showOnly('pause');
        else if (world.status === 'over') {
          els.overReason.textContent = world.log.length
            ? world.log[world.log.length - 1].text : 'The Kestrel was lost.';
          els.overScore.textContent = `Score ${world.score} · ${surveyedCount(world)} of ${world.sites.length} sites surveyed`;
          showOnly('over');
          audio.play('lose');
        } else if (world.status === 'win') {
          els.winScore.textContent = `Final score ${world.score}`;
          els.winDetail.textContent =
            `${world.sites.length} sites surveyed · ${world.ore} ore · mission time ${fmtTime(world.time)}`;
          showOnly('win');
          audio.play('win');
        } else showOnly(null);
      }
    },
    reset() {
      lastLogLen = -1;
      lastStatus = '';
      els.log.innerHTML = '';
    },
  };
}
