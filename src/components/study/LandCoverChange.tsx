import { className, numberText, percentText, type LandCover } from '../../data/studies'

const OF: Record<string, string> = {
  class: 'of the cells that could change',
  subbasins: 'of the chosen subbasins',
  basin: 'of the basin',
}
const RULES: Record<string, string> = {
  nearest: 'The cells nearest to the new land cover changed first.',
  flattest: 'The flattest cells changed first.',
  random: 'The cells were drawn at random',
}

/** The percentage that was asked for, and what whole cells made of it. */
function Share({ cover: { recipe, share } }: { cover: LandCover }) {
  if (!share) return null
  const rule = String(recipe.rule)
  return (
    <p>
      Asked for {String(recipe.percent)} % {OF[String(recipe.percent_of)]}, reached{' '}
      {numberText(share.achieved_percent)} % with {share.cells.toLocaleString('en')} whole cells.{' '}
      {RULES[rule] ?? rule}
      {rule === 'random' && `, with seed ${String(recipe.seed)}.`}
      {share.equal_taken < share.equal_cells &&
        ` ${share.equal_cells.toLocaleString('en')} cells were equal for the last ${share.equal_taken.toLocaleString('en')} places, and the northern ones were taken.`}
    </p>
  )
}

/** What an alternative changed on the maps of the model. */
export function LandCoverChange({ cover }: { cover: LandCover }) {
  const { change, selection, classes, maps, transitions } = cover
  const nameOf = (number: number) =>
    className(classes.find((each) => each.number === number) ?? { number, name: null })
  const changed = classes.filter((each) => each.before_km2 !== each.after_km2)
  return (
    <>
      <p>
        <strong>{numberText(change.area_km2)} km²</strong> gets another land cover. That is{' '}
        {numberText(change.percent_of_selection)} % of the chosen subbasins (
        {selection.subbasins.length}) and {numberText(change.percent_of_catchment)} % of the basin.
      </p>
      <Share cover={cover} />
      <details>
        <summary>What changes on the maps</summary>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Area per class">
          <table>
            <caption>Area per class, km²</caption>
            <thead>
              <tr>
                <th scope="col">Class</th>
                <th scope="col">Now</th>
                <th scope="col">In the alternative</th>
              </tr>
            </thead>
            <tbody>
              {changed.map((each) => (
                <tr key={each.number}>
                  <th scope="row">{className(each)}</th>
                  <td>{numberText(each.before_km2)}</td>
                  <td>{numberText(each.after_km2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul>
          {transitions.slice(0, 20).map(({ from, to, area_km2 }) => (
            <li key={`${from} ${to}`}>
              {nameOf(from)} becomes {nameOf(to)}: {numberText(area_km2)} km²
            </li>
          ))}
          {transitions.length > 20 && <li>and {transitions.length - 20} other changes</li>}
        </ul>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Input maps">
          <table>
            <caption>Input maps of the model, average over the chosen subbasins</caption>
            <thead>
              <tr>
                <th scope="col">Map</th>
                <th scope="col">Changed cells</th>
                <th scope="col">Now</th>
                <th scope="col">In the alternative</th>
              </tr>
            </thead>
            <tbody>
              {maps.map((map) => (
                <tr key={map.name}>
                  <th scope="row">
                    {map.title} {map.unit && <small>{map.unit}</small>}
                    <br />
                    <small className="muted">{map.name}.asc</small>
                  </th>
                  <td>{map.cells.toLocaleString('en')}</td>
                  <td>{map.mean_before === null ? '–' : numberText(map.mean_before)}</td>
                  <td>
                    {map.mean_after === null ? '–' : numberText(map.mean_after)}
                    {map.mean_before !== null &&
                      map.mean_after !== null &&
                      map.mean_before !== 0 && (
                        <small>
                          {' '}
                          {percentText(
                            (100 * (map.mean_after - map.mean_before)) / map.mean_before,
                          )}
                        </small>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  )
}
