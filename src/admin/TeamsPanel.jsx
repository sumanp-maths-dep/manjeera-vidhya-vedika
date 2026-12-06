import { addTeam, updateTeam, removeTeam, MAX_TEAMS, MAX_MEMBERS } from '../engine.js';
import { teamColor } from '../util.js';

export default function TeamsPanel({ state, act }) {
  const { teams } = state;
  const maxTeams = Math.min(MAX_TEAMS, state.settings.maxTeams || MAX_TEAMS);
  return (
    <div>
      <div className="run-head">
        <h2>Teams</h2>
        <span className="muted">{teams.length} / {maxTeams} registered · up to {MAX_MEMBERS} members each</span>
        <div className="grow" />
        <button className="btn primary" disabled={teams.length >= maxTeams} onClick={() => act(addTeam)}>+ Add team</button>
      </div>
      {!teams.length && <div className="panel muted">No teams yet. Press “Add team”. Teams play in the order A, B, C…</div>}
      <div className="team-grid">
        {teams.map((t) => (
          <div className="team-card" key={t.id} style={{ borderTopColor: teamColor(t.id) }}>
            <div className="team-head">
              <span className="team-badge" style={{ background: teamColor(t.id) }}>{t.id}</span>
              <input
                className="team-name"
                value={t.name}
                maxLength={24}
                onChange={(e) => act((s) => updateTeam(s, t.id, { name: e.target.value }), { undoable: false })}
              />
              <button
                className="btn ghost small"
                onClick={() => { if (window.confirm(`Remove ${t.name}? Its marks are removed too.`)) act((s) => removeTeam(s, t.id)); }}
              >Remove</button>
            </div>
            {t.members.map((m, i) => (
              <input
                key={i}
                placeholder={`Member ${i + 1}`}
                value={m}
                maxLength={30}
                onChange={(e) => act((s) => updateTeam(s, t.id, { members: t.members.map((x, j) => (j === i ? e.target.value : x)) }), { undoable: false })}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
