// Private by default outside the hosted game. The standalone build never contacts Signal.
export const leaderboardAvailable = import.meta.env.MODE !== 'standalone'
  && import.meta.env.VITE_SIGNAL_LEADERBOARD !== 'off'
  && location.origin === 'https://hardflip.miguelsolorio.com'

const endpoint = 'https://api.miguelsolorio.com/hardflip/scores'
const pick = (words) => words[Math.floor(Math.random() * words.length)]
export function alias(previous) {
  const first = pick(['Turbo', 'Icy', 'Neon', 'Lunar', 'Swift', 'Wild', 'Royal', 'Cosmic', 'Hot', 'Mega'])
  const last = pick(['Moth', 'Lynx', 'Tiger', 'Panda', 'Otter', 'Finch', 'Raven', 'Gecko', 'Fox', 'Shark'])
  const suffix = Math.floor(Math.random() * 90 + 10)
  const name = first + last + suffix
  return previous === name ? first + last + (suffix === 99 ? 10 : suffix + 1) : name
}

async function request(body) {
  if (!leaderboardAvailable) throw new Error('Offline')
  const response = await fetch(endpoint, {
    method: body ? 'POST' : 'GET',
    ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(6000),
  })
  if (!response.ok) throw new Error('Scores unavailable')
  return response.json()
}

export async function publishScore(note, player, { score, bestCombo, landed }) {
  // Only update this run's note. Starting another run never waits for the network.
  try {
    const result = await request({ player, score, combo: bestCombo, landed })
    if (result.ok !== true) throw new Error('Missing confirmation')
    note.textContent = 'Published as ' + player + '. See the top 25 in High scores.'
  } catch {
    note.textContent = 'Couldn’t confirm the post. Your local records are safe.'
  }
}

export async function loadScores(list, note) {
  try {
    const { scores } = await request()
    if (!Array.isArray(scores)) throw new Error('Missing scores')
    const rows = scores.slice(0, 25).map(({ player, score }, index) => {
      if (typeof player !== 'string' || !/^[a-zA-Z0-9_ -]{1,16}$/.test(player)
        || !Number.isInteger(score) || score < 1 || score > 100000000) throw new Error('Invalid entry')
      const row = document.createElement('li')
      row.className = 'stat'
      const name = document.createElement('span')
      const points = document.createElement('b')
      name.textContent = player
      points.textContent = score.toLocaleString('en-US')
      row.append(String(index + 1).padStart(2, '0'), name, points)
      return row
    })
    list.replaceChildren(...rows)
    note.textContent = rows.length
      ? 'Top ' + rows.length + ' across all parks. Scores are self-reported.'
      : 'No scores yet. Finish a 2 Min Session to post the first one.'
  } catch {
    note.textContent = 'Global scores unavailable. Switch to This device to see your records.'
  }
}
