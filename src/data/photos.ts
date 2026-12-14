const gallery = [
  { id: 'harbour', filename: 'harbour.svg', alt: '海港的暮色与长桥' },
  { id: 'rain', filename: 'rain.svg', alt: '雨幕中的城市灯火' },
  { id: 'palette', filename: 'palette.svg', alt: '霞光中的群山' },
  { id: 'tide', filename: 'tide.svg', alt: '潮水拍打海岸' },
  { id: 'hero', filename: 'beacon.svg', alt: '海岬上的灯塔' },
  { id: 'sail', filename: 'sail.svg', alt: '驶向远山的白帆' },
];

export const photos = gallery.map(entry => ({
  width: 1600, height: 900, position: '50% 50%', caption: '',
  full: '/photos/' + entry.filename, thumb: '/photos/' + entry.filename,
  ...entry,
}));
export const photography = Object.fromEntries(photos.map(photo => [photo.id, photo]));
export const dimensions = Object.fromEntries(photos.map(({ id, full, thumb, width, height }) => [
  id, { full: [{ src: full, width, height }], thumbnail: [{ src: thumb, width, height }] },
]));
