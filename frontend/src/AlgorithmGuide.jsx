import React from 'react'

const topics = [
  {
    title: 'Merge sort', technique: 'Divide and conquer',
    detail: 'Split the cargo list in half recursively. Merge the sorted halves by comparing their first unmerged items. Equal keys keep their original order.',
    code: 'sort(items, key):\n  if size ≤ 1: return items\n  sort each half recursively\n  merge both halves using key',
    complexity: 'Time O(n log n), auxiliary space O(n).',
    use: 'Ranks cargo by profit, weight, volume or efficiency. Stable ties preserve input order.',
    limit: 'Sorting establishes priorities. It cannot establish a physically feasible load.'
  },
  {
    title: 'Greedy cargo selection', technique: 'Greedy',
    detail: 'Give each package a score based on its profit and the fraction of payload and volume it would consume.',
    code: 'score = profit / (weight / payload + volume / truck volume)\norder = merge_sort(cargo, score, descending)\nfor package in order: attempt placement',
    complexity: 'Ranking time O(n log n), space O(n). The placement stage adds its own cost.',
    use: 'Quickly ranks urgent freight for a single truck. A rejected item leaves room for the next candidate.',
    limit: 'A high score can use capacity that a better combination of lower-scoring packages would share.'
  },
  {
    title: 'Two-dimensional 0/1 knapsack', technique: 'Dynamic programming',
    detail: 'For every package, compare keeping the current best profit with taking the package. Traverse both capacities in descending order to use each item at most once.',
    code: 'best[w,v] = max(best[w,v], profit + best[w − weight,v − volume])\nif taking improves profit: store the chosen item bit mask\nreconstruct by reading the final mask',
    complexity: 'O(nWV) time and O(WV) table entries. Each selection mask can store up to n bits.',
    use: 'Chooses a profit-maximizing subset for the discretized weight and volume model. Costs round up and capacity rounds down.',
    limit: 'Rounding can exclude feasible subsets. Geometric constraints enter during packing, where unselected alternatives can fill gaps.'
  },
  {
    title: 'Three-dimensional placement', technique: 'Greedy heuristic',
    detail: 'Try permitted axis-aligned rotations at candidate corners. Visit lower corners first to favor floor loading, then try supported positions.',
    code: 'for package in priority order:\n  check remaining payload and volume\n  try compatible corners and orientations\n  place if inside, supported and collision-free\n  add new corners or record a rejection',
    complexity: 'Worst-case O(n³) time with O(n) stored corners and placements.',
    use: 'Produces coordinates for loading rectangular freight with one supporting stackable box per elevated package.',
    limit: 'Fixed placement order and a limited set of corners can miss feasible layouts. Support strength, axle loads and restraints are outside the model.'
  },
]

export default function AlgorithmGuide() {
  return <div className="guide">{topics.map(topic => <article className="paper" key={topic.title}>
    <div className="eyebrow">{topic.technique}</div><h2>{topic.title}</h2>
    <p>{topic.detail}</p><pre>{topic.code}</pre><p><strong>{topic.complexity}</strong></p>
    <p>{topic.use}</p><p>{topic.limit}</p>
  </article>)}</div>
}
