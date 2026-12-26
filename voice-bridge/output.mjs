// Website -> Discord only. Track the resource as well as the writable stream:
// the player can go idle while the old PassThrough still accepts writes.
export function discordOutput({player, create, encode, quiet, clock = () => performance.now(), report = () => {}}) {
  let current = null, nextAttempt = 0, lastWarning = -Infinity, lastProgress = -Infinity;
  const limit = quiet.length * 4; // Four 20 ms PCM frames, never queue an unbounded backlog.

  function retire(slot, reason, delay = 0) {
    if (!slot || slot !== current) return;
    current = null; // stop() and destroy() can emit their own lifecycle events.
    nextAttempt = clock() + delay;
    if (player.state.resource === slot.resource) player.stop(true);
    slot.pipe.destroy();
    if (reason && clock() - lastWarning >= 5000) {
      lastWarning = clock();
      report('Discord output recovering: ' + reason);
    }
  }

  player.on('stateChange', (old, next) => {
    if (next.status === 'idle' && current && old.resource === current.resource) retire(current, 'idle');
  });
  player.on('error', error => {
    if (current && error.resource === current.resource) retire(current, 'player error', 200);
  });

  function start(now) {
    const {pipe, resource} = create();
    const slot = current = {pipe, resource, duration: resource.playbackDuration, advanced: now, empty: 0};
    pipe.on('error', () => retire(slot, 'stream error', 200));
    pipe.on('close', () => retire(slot, 'stream closed'));
    player.play(resource);
  }

  function tick(frame) {
    const now = clock();
    if (current) {
      const s = current;
      if (s.pipe.destroyed || s.pipe.writableEnded || s.resource.ended || player.state.resource !== s.resource) {
        retire(s, 'inactive resource');
      } else if (s.duration !== s.resource.playbackDuration) {
        s.duration = s.resource.playbackDuration;
        s.advanced = now;
        if (now - lastProgress >= 60000) {
          report('Discord output playback advancing');
          lastProgress = now;
        }
      } else if (frame && now - s.advanced >= 600) {
        retire(s, 'playback stalled');
      }
    }
    if (!current && frame && now >= nextAttempt) start(now);
    const s = current;
    if (!s) return;
    if (frame) s.empty = 0;
    else if (++s.empty >= 12) {
      // Normal end of a talk burst. Let the encoder drain, ignoring late events.
      current = null;
      s.pipe.end();
      return;
    }
    if (s.pipe.writableLength < limit) s.pipe.write(frame ? encode(frame) : quiet);
  }
  return {tick, stop: () => retire(current)};
}
