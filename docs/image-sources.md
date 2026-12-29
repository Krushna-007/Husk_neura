# Image sources

Places with good, less common pictures. Checked on 28 December 2026 by asking each one for its search or API page.
"Used" means a picture from there is on the site. "Tried" means pictures were downloaded and looked at.

| # | Source | Good for | State |
|---|---|---|---|
| 1 | [The Cleveland Museum of Art, open access](https://www.clevelandart.org/open-access) | Sculpture and objects on plain grounds, very large files, simple API | Used |
| 2 | [The Metropolitan Museum of Art](https://www.metmuseum.org/art/collection) | Instruments, clocks, porcelain, Egypt | Used |
| 3 | [SMK, National Gallery of Denmark](https://open.smk.dk) | Plaster casts, hands, paintings | Tried |
| 4 | [Wellcome Collection](https://wellcomecollection.org/images) | Medicine, anatomy models, old science | Tried |
| 5 | [NASA Image Library](https://images.nasa.gov) | Space suits, machines, planets | Tried |
| 6 | [Wikimedia Commons](https://commons.wikimedia.org) | Nearly everything, such as the Mark I Perceptron | Tried |
| 7 | [Rijksmuseum](https://www.rijksmuseum.nl/en/collection) | Dutch masters, ship models, prints | Opens |
| 8 | [Paris Musees](https://www.parismuseescollections.paris.fr/en) | Fashion, posters, street life | Opens |
| 9 | [Te Papa](https://collections.tepapa.govt.nz) | Shells, birds, Pacific objects | Opens |
| 10 | [Internet Archive](https://archive.org/details/image) | Old catalogues and manuals | Opens |
| 11 | [Flickr Commons](https://www.flickr.com/commons) | Archive photographs | Opens |
| 12 | [Getty Museum](https://www.getty.edu/art/collection) | Antiquities, early photographs | Opens |
| 13 | [Artvee](https://artvee.com) | Posters, illustration, book covers | Opens |
| 14 | [The Public Domain Review](https://publicdomainreview.org/collections) | Odd and rare books, chosen by people | Opens |
| 15 | [NYPL Digital Collections](https://digitalcollections.nypl.org) | Maps, menus, theatre | Opens |
| 16 | [Art Institute of Chicago](https://www.artic.edu/collection) | Design, paintings | Browser only |
| 17 | [National Gallery of Art](https://www.nga.gov/collection) | Paintings, drawings | Browser only |
| 18 | [Smithsonian Open Access](https://www.si.edu/openaccess) | Computers, aircraft, 3D scans | Browser only |
| 19 | [Library of Congress](https://www.loc.gov/pictures) | Posters, early photography | Browser only |
| 20 | [Biodiversity Heritage Library](https://www.biodiversitylibrary.org) | Plants and animals, drawn | Browser only |
| 21 | [Europeana](https://www.europeana.eu) | Many European museums in one search | Browser only |
| 22 | [Walters Art Museum](https://art.thewalters.org) | Manuscripts, jewellery | Browser only |
| 23 | [Science History Institute](https://digital.sciencehistory.org) | Lab glass, instruments, colour charts | Browser only |
| 24 | [Public Domain Image Archive](https://pdimagearchive.org) | Hand-picked, strange, fun to browse | Not checked |
| 25 | [Openverse](https://openverse.org) | Search across many of these at once | Browser only |

"Browser only" sites turned away the script, so nothing was taken from them. A person can open them.

## Objects on the site

| File in `public/objects` | Object |
|---|---|
| `horse.webp` | [Statuette of a Horse](https://clevelandart.org/art/1991.49), Cleveland |
| `rabbit.webp` | [Rabbit](https://clevelandart.org/art/1966.449), Cleveland |
| `monkey.webp` | [Monkey](https://clevelandart.org/art/1924.350), Cleveland |
| `owl.webp` | [Owl](https://www.metmuseum.org/art/collection/search/203559), The Met |
| `hippo.webp` | [Hippopotamus figurine](https://www.metmuseum.org/art/collection/search/545886), The Met |
| `astrolabe.webp` | [Astrolabe](https://www.metmuseum.org/art/collection/search/923639), The Met |
| `automaton.webp` | [Automaton in the form of a frog](https://www.metmuseum.org/art/collection/search/505643), The Met |

## Adding one

`swift scripts/cut-out.swift out/ picture.jpg` takes the background away with the Mac's own Vision engine. Then save it as
WebP, at most 1100 pixels, in `public/objects`, and describe it in `src/home/objects.ts`.
