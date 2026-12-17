import { groupBoqBySection } from './boqSections';

export function groupLabourBoq(schedule = []) {
  const sections = groupBoqBySection(schedule);
  const civilTitles = ['Foundation & Substructure Works', 'Plinth Beams & Basement Works',
    'Superstructure Brickwork, Plastering & RCC', 'Staircase Works'];
  const civil = sections.filter(section => civilTitles.includes(section.title));
  const result = [
    ...(civil.length ? [{ title: 'Foundation & Substructure Works to Staircase Works', items: civil.flatMap(section => section.items) }] : []),
    ...sections.filter(section => !civilTitles.includes(section.title)),
  ];
  if (!result.some(section => section.title === 'Painting Work')) {
    const index = result.findIndex(section => section.title === 'Additional / External Works');
    result.splice(index < 0 ? result.length : index, 0, { title: 'Painting Work', items: [] });
  }
  if (!result.some(section => section.title === 'Additional / External Works')) {
    result.push({ title: 'Additional / External Works', items: [] });
  }
  return result;
}
