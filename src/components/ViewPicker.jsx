import './view-picker.css'

export default function ViewPicker({ view = 'black' }) {
  return (
    <select className="view-picker" aria-label="Landing page design" value={view}
      onChange={({ target }) => window.location.assign('/?view=' + target.value)}>
      <option value="black">Black</option>
      <option value="tour">Tour</option>
      <option value="motion">Motion</option>
    </select>
  )
}
