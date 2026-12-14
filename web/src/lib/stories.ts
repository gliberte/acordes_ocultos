import { supabase } from './supabase';
import type { StoryItem, Scene } from './types';
import { getCategoryInfo } from './categories';
import { extractCleanSummary, parseFrontmatter } from './markdown';
import chroniclesMap from '../data/chronicles.json';
import chroniclesEnMap from '../data/chronicles_en.json';
import secretChordsTracker from '../data/secret_chords_tracker.json';
import availableCoversList from '../data/available_covers.json';
import availableHeroesList from '../data/available_heroes.json';
import availablePromosMap from '../data/available_promos.json';
import storiesCatalogFallback from '../data/stories_catalog.json';
import fs from 'node:fs';
import path from 'node:path';

const availableCovers = new Set<string>(availableCoversList);
const availableHeroes = new Set<string>(availableHeroesList);

// Clean English or text-free cover overrides for chronicles whose Spanish cover has baked-in Spanish text
const ENGLISH_COVER_OVERRIDES: Record<string, string> = {
  'pink-floyd-another-brick-in-the-wall-part-2': '/articles/pink-floyd-another-brick-in-the-wall-part-2/images/cover_eng.webp',
  'pink-floyd-the-great-gig-in-the-sky': '/articles/pink-floyd-the-great-gig-in-the-sky/images/clare_torry_microfono_cabina.webp',
  'bob-seger-against-the-wind': '/articles/bob-seger-against-the-wind/images/scene-06.webp',
};

// In-memory cache for serverless runtimes to avoid redundant network egress
let cachedStories: { data: StoryItem[]; timestamp: number } | null = null;
const CACHE_TTL_MS = 30 * 1000; // 30 seconds cache

export function clearStoriesCache(): void {
  cachedStories = null;
}

export function slugify(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

// Explicit aliases for compiled chronicle keys matching special production slugs
export const CHRONICLE_ALIASES: Record<string, string> = {
  'demis-roussos-morir-al-lado-de-mi-amor-historia-en-los-acordes': 'demis-roussos-morir-al-lado-de-mi-amor-historia-en-los-acordes',
  'demis-roussos-morir-al-lado-de-mi-amor-historia-en-los-acordes-tiktok': 'demis-roussos-morir-al-lado-de-mi-amor-historia-en-los-acordes',
  'demis-roussos-morir-al-lado-de-mi-amor': 'demis-roussos-morir-al-lado-de-mi-amor-historia-en-los-acordes',
  'morir-al-lado-de-mi-amor': 'demis-roussos-morir-al-lado-de-mi-amor-historia-en-los-acordes',
  'morir-de-tu-mano-la-historia-de-un-amor-que-vencio-el-miedo-al-final': 'demis-roussos-morir-al-lado-de-mi-amor-historia-en-los-acordes',
  'morirdetumanolahistoriadeunamorquevencioelmiedoalfinal': 'demis-roussos-morir-al-lado-de-mi-amor-historia-en-los-acordes',
  'camilo-sesto-vivir-asi-es-morir-de-amor-catedrales-de-leyenda': 'camilo-sesto-vivir-asi-es-morir-de-amor-catedrales-de-leyenda',
  'camilo-sesto-vivir-asi-es-morir-de-amor-catedrales-de-leyenda-tiktok': 'camilo-sesto-vivir-asi-es-morir-de-amor-catedrales-de-leyenda',
  'camilo-sesto-vivir-asi-es-morir-de-amor': 'camilo-sesto-vivir-asi-es-morir-de-amor-catedrales-de-leyenda',
  'camilo-sesto': 'camilo-sesto-vivir-asi-es-morir-de-amor-catedrales-de-leyenda',
  'vivir-asi-es-morir-de-amor': 'camilo-sesto-vivir-asi-es-morir-de-amor-catedrales-de-leyenda',
  'aposto-su-fortuna-contra-la-censura-y-dejo-la-cima-por-su-hijo-la-historia-real-de-camilo-sesto': 'camilo-sesto-vivir-asi-es-morir-de-amor-catedrales-de-leyenda',
  'apostosufortunacontralacensuraydejolacimaporsuhijolahistoriarealdecamilosesto': 'camilo-sesto-vivir-asi-es-morir-de-amor-catedrales-de-leyenda',
  'kurt-cobain-something-in-the-way-acordes-ocultos': 'kurt-cobain-something-in-the-way-acordes-ocultos',
  'kurt-cobain-something-in-the-way-secret-chords': 'kurt-cobain-something-in-the-way-acordes-ocultos',
  'kurt-cobain-y-el-susurro-de-something-in-the-way': 'kurt-cobain-something-in-the-way-acordes-ocultos',
  'kurtcobainyelsusurrodesomethingintheway': 'kurt-cobain-something-in-the-way-acordes-ocultos',
  'bill-withers-lean-on-me-acordes-ocultos': 'bill-withers-lean-on-me-acordes-ocultos',
  'bill-withers-lean-on-me-secret-chords': 'bill-withers-lean-on-me-acordes-ocultos',
  'bill-withers-lean': 'bill-withers-lean-on-me-acordes-ocultos',
  'leanonme': 'bill-withers-lean-on-me-acordes-ocultos',
  'hector-lavoe-willie-colon-aires-de-navidad-acordes-ocultos': 'hector-lavoe-willie-colon-aires-de-navidad-acordes-ocultos',
  'hector-lavoe-willie-colon-aires-de-navidad-acordes-ocultos-tiktok': 'hector-lavoe-willie-colon-aires-de-navidad-acordes-ocultos',
  'hector-lavoe-willie-colon-aires-de-navidad': 'hector-lavoe-willie-colon-aires-de-navidad-acordes-ocultos',
  'aires-de-navidad': 'hector-lavoe-willie-colon-aires-de-navidad-acordes-ocultos',
  'asalto-navideno': 'hector-lavoe-willie-colon-aires-de-navidad-acordes-ocultos',
  'ray-conniff-ring-christmas-bells-1962': 'ray-conniff-ring-christmas-bells-1962',
  'ray-conniff-ring-christmas-bells-1962-tiktok': 'ray-conniff-ring-christmas-bells-1962',
  'ray-conniff-ring-christmas-bells-secret-chords': 'ray-conniff-ring-christmas-bells-1962',
  'ring-christmas-bells': 'ray-conniff-ring-christmas-bells-1962',
  'carol-of-the-bells': 'ray-conniff-ring-christmas-bells-1962',
  'shchedryk': 'ray-conniff-ring-christmas-bells-1962',
  'dan-fogelberg-leader-of-the-band-1981': 'dan-fogelberg-leader-of-the-band-1981',
  'dan-fogelberg-leader-of-the-band-1981-tiktok': 'dan-fogelberg-leader-of-the-band-1981',
  'dan-fogelberg-leader-of-the-band-secret-chords': 'dan-fogelberg-leader-of-the-band-1981',
  'leader-of-the-band': 'dan-fogelberg-leader-of-the-band-1981',
  'la-cancion-que-dan-fogelberg-le-escribio-a-su-padre-antes-de-que-fuera-demasiado-tarde': 'dan-fogelberg-leader-of-the-band-1981',
  'lacancionquedanfogelbergleescribioasupadreantesdequefuerademasiadotarde': 'dan-fogelberg-leader-of-the-band-1981',
  'cristian-castro-veronica-1999': 'cristian-castro-veronica-1999',
  'cristian-castro-veronica-1999-tiktok': 'cristian-castro-veronica-1999',
  'cristian-castro-veronica': 'cristian-castro-veronica-1999',
  'veronica': 'cristian-castro-veronica-1999',
  'a-los-21-anos-quedo-embarazada-y-lo-crio-sola-la-historia-real-detras-de-veronica-de-cristian-castro': 'cristian-castro-veronica-1999',
  'alos21anosquedoembarazadaylocriosolalahistoriarealdetrasdeveronicadecristiancastro': 'cristian-castro-veronica-1999',
  'abba-slipping-through-my-fingers-1981': 'abba-slipping-through-my-fingers-1981',
  'abba-slipping-through-my-fingers-1981-tiktok': 'abba-slipping-through-my-fingers-1981',
  'abba-slipping-through-my-fingers-secret-chords': 'abba-slipping-through-my-fingers-1981',
  'slipping-through-my-fingers': 'abba-slipping-through-my-fingers-1981',
  'se-me-esta-escapando': 'abba-slipping-through-my-fingers-1981',
  'la-cancion-que-bjorn-escribio-sobre-su-hija-y-le-pidio-cantar-a-su-exesposa-agnetha': 'abba-slipping-through-my-fingers-1981',
  'lacancionquebjornescribiosobresuhijaylepidiocantarasuexesposaagnetha': 'abba-slipping-through-my-fingers-1981',
  'dan-fogelberg-same-old-lang-syne-1980': 'dan-fogelberg-same-old-lang-syne-1980',
  'dan-fogelberg-same-old-lang-syne-1980-tiktok': 'dan-fogelberg-same-old-lang-syne-1980',
  'dan-fogelberg-same-old-lang-syne-secret-chords': 'dan-fogelberg-same-old-lang-syne-1980',
  'same-old-lang-syne': 'dan-fogelberg-same-old-lang-syne-1980',
  'el-reencuentro-de-nochebuena-cuyo-nombre-dan-fogelberg-guardo-hasta-morir': 'dan-fogelberg-same-old-lang-syne-1980',
  'elreencuentrodenochebuenacuyonombredanfogelbergguardohastamorir': 'dan-fogelberg-same-old-lang-syne-1980',
  'caifanes-no-dejes-que-1992': 'caifanes-no-dejes-que-1992',
  'caifanes-no-dejes-que-1992-tiktok': 'caifanes-no-dejes-que-1992',
  'caifanes-no-dejes-que': 'caifanes-no-dejes-que-1992',
  'no-dejes-que': 'caifanes-no-dejes-que-1992',
  'el-vaso-vacio-y-la-musa-secreta-detras-de-no-dejes-que-de-caifanes': 'caifanes-no-dejes-que-1992',
  'elvasovacioylamusasecretadetrasdenodejesquedecaifanes': 'caifanes-no-dejes-que-1992',
  'nat-king-cole-the-christmas-song-1946': 'nat-king-cole-the-christmas-song-1946',
  'nat-king-cole-the-christmas-song-1946-tiktok': 'nat-king-cole-the-christmas-song-1946',
  'nat-king-cole-the-christmas-song': 'nat-king-cole-the-christmas-song-1946',
  'the-christmas-song': 'nat-king-cole-the-christmas-song-1946',
  'el-villancico-mas-calido-del-invierno-nacio-en-medio-de-una-ola-de-calor': 'nat-king-cole-the-christmas-song-1946',
  'elvillancicomascalidodelinviernonacioenmediodeunaoladecalor': 'nat-king-cole-the-christmas-song-1946',
  'john-lennon-yoko-ono-happy-xmas-war-is-over-1971': 'john-lennon-yoko-ono-happy-xmas-war-is-over-1971',
  'john-lennon-yoko-ono-happy-xmas-war-is-over-1971-tiktok': 'john-lennon-yoko-ono-happy-xmas-war-is-over-1971',
  'john-lennon-happy-xmas-war-is-over': 'john-lennon-yoko-ono-happy-xmas-war-is-over-1971',
  'happy-xmas-war-is-over': 'john-lennon-yoko-ono-happy-xmas-war-is-over-1971',
  'los-dos-susurros-secretos-al-inicio-de-happy-xmas-war-is-over': 'john-lennon-yoko-ono-happy-xmas-war-is-over-1971',
  'losdossusurrossecretosaliniciodehappyxmaswarisover': 'john-lennon-yoko-ono-happy-xmas-war-is-over-1971',
  'mecano-un-ano-mas-1988': 'mecano-un-ano-mas-1988',
  'mecano-un-ano-mas-1988-tiktok': 'mecano-un-ano-mas-1988',
  'mecano-un-ano-mas': 'mecano-un-ano-mas-1988',
  'un-ano-mas': 'mecano-un-ano-mas-1988',
  'un-ano-mas-la-cancion-de-abrazos-que-termino-sonando-en-una-plaza-vacia': 'mecano-un-ano-mas-1988',
  'unanomaslacanciondeabrazosqueterminosonandoenunaplazavacia': 'mecano-un-ano-mas-1988',
  'el-disco-grabado-a-contrarreloj-en-1970-que-llevo-la-parranda-de-puerto-rico-al-invierno-del-bronx': 'hector-lavoe-willie-colon-aires-de-navidad-acordes-ocultos',
  'eldiscograbadoacontrarrelojen1970quellevolaparrandadepuertoricoalinviernodelbronx': 'hector-lavoe-willie-colon-aires-de-navidad-acordes-ocultos',
  'nestor-zavarce-faltan-cinco-pa-las-doce-acordes-ocultos': 'nestor-zavarce-faltan-cinco-pa-las-doce-acordes-ocultos',
  'nestor-zavarce-faltan-cinco-pa-las-doce-acordes-ocultos-tiktok': 'nestor-zavarce-faltan-cinco-pa-las-doce-acordes-ocultos',
  'nestor-zavarce-faltan-cinco-pa-las-doce': 'nestor-zavarce-faltan-cinco-pa-las-doce-acordes-ocultos',
  'faltan-cinco-pa-las-doce': 'nestor-zavarce-faltan-cinco-pa-las-doce-acordes-ocultos',
  'oswaldo-oropeza': 'nestor-zavarce-faltan-cinco-pa-las-doce-acordes-ocultos',
  'la-cancion-de-relleno-de-1963-que-detiene-el-tiempo-cada-31-de-diciembre': 'nestor-zavarce-faltan-cinco-pa-las-doce-acordes-ocultos',
  'lacancionderellenode1963quedetieneeltiempocada31dediciembre': 'nestor-zavarce-faltan-cinco-pa-las-doce-acordes-ocultos',
  'tony-camargo-el-ano-viejo-acordes-ocultos': 'tony-camargo-el-ano-viejo-acordes-ocultos',
  'tony-camargo-el-ano-viejo-acordes-ocultos-tiktok': 'tony-camargo-el-ano-viejo-acordes-ocultos',
  'tony-camargo-el-ano-viejo': 'tony-camargo-el-ano-viejo-acordes-ocultos',
  'el-ano-viejo': 'tony-camargo-el-ano-viejo-acordes-ocultos',
  'crescencio-salcedo': 'tony-camargo-el-ano-viejo-acordes-ocultos',
  'el-compositor-descalzo-que-creo-el-ano-viejo-y-murio-sin-recibir-regalias': 'tony-camargo-el-ano-viejo-acordes-ocultos',
  'elcompositordescalzoquecreoelanoviejoymuriosinrecibirregalias': 'tony-camargo-el-ano-viejo-acordes-ocultos',
  'dulce-dejame-volver-contigo-catedrales-de-leyenda': 'dulce-dejame-volver-contigo-catedrales-de-leyenda',
  'dulce-dejame-volver-contigo-catedrales-de-leyenda-tiktok': 'dulce-dejame-volver-contigo-catedrales-de-leyenda',
  'dulce-dejame-volver-contigo': 'dulce-dejame-volver-contigo-catedrales-de-leyenda',
  'dulce': 'dulce-dejame-volver-contigo-catedrales-de-leyenda',
  'dejame-volver-contigo': 'dulce-dejame-volver-contigo-catedrales-de-leyenda',
  'la-voz-que-jose-jose-descubrio-en-monterrey-y-que-partio-en-plena-navidad': 'dulce-dejame-volver-contigo-catedrales-de-leyenda',
  'lavozquejosejosedescubrioenmonterreyyquepartioenplenanavidad': 'dulce-dejame-volver-contigo-catedrales-de-leyenda',
  'silent-night-noche-de-paz-tregua-1914-acordes-ocultos': 'silent-night-noche-de-paz-tregua-1914-acordes-ocultos',
  'silent-night-noche-de-paz-tregua-1914-acordes-ocultos-tiktok': 'silent-night-noche-de-paz-tregua-1914-acordes-ocultos',
  'silent-night-noche-de-paz-tregua-1914': 'silent-night-noche-de-paz-tregua-1914-acordes-ocultos',
  'silent-night': 'silent-night-noche-de-paz-tregua-1914-acordes-ocultos',
  'noche-de-paz': 'silent-night-noche-de-paz-tregua-1914-acordes-ocultos',
  'la-noche-en-que-noche-de-paz-detuvo-la-primera-guerra-mundial': 'silent-night-noche-de-paz-tregua-1914-acordes-ocultos',
  'lanocheenquenochedepazdetuvolaprimeraguerramundial': 'silent-night-noche-de-paz-tregua-1914-acordes-ocultos',
  'luis-aguile-ven-a-mi-casa-esta-navidad-acordes-ocultos': 'luis-aguile-ven-a-mi-casa-esta-navidad-acordes-ocultos',
  'luis-aguile-ven-a-mi-casa-esta-navidad-acordes-ocultos-tiktok': 'luis-aguile-ven-a-mi-casa-esta-navidad-acordes-ocultos',
  'luis-aguile-ven-a-mi-casa-esta-navidad': 'luis-aguile-ven-a-mi-casa-esta-navidad-acordes-ocultos',
  'ven-a-mi-casa-esta-navidad': 'luis-aguile-ven-a-mi-casa-esta-navidad-acordes-ocultos',
  'el-himno-navideno-que-no-nombra-ni-la-nieve-ni-a-santa-solo-la-soledad-del-inmigrante': 'luis-aguile-ven-a-mi-casa-esta-navidad-acordes-ocultos',
  'elhimnonavidenoquenonombranilanieveniasantasololasoledaddelinmigrante': 'luis-aguile-ven-a-mi-casa-esta-navidad-acordes-ocultos',
  'harry-simeone-chorale-the-little-drummer-boy-acordes-ocultos': 'harry-simeone-chorale-the-little-drummer-boy-acordes-ocultos',
  'harry-simeone-chorale-the-little-drummer-boy-acordes-ocultos-tiktok': 'harry-simeone-chorale-the-little-drummer-boy-acordes-ocultos',
  'harry-simeone-chorale-the-little-drummer-boy': 'harry-simeone-chorale-the-little-drummer-boy-acordes-ocultos',
  'the-little-drummer-boy': 'harry-simeone-chorale-the-little-drummer-boy-acordes-ocultos',
  'el-nino-del-tambor': 'harry-simeone-chorale-the-little-drummer-boy-acordes-ocultos',
  'todos-creen-que-el-nino-del-tambor-es-un-villancico-medieval-pero-lo-escribio-en-1941-una-profesora-bajo-un-nombre-falso': 'harry-simeone-chorale-the-little-drummer-boy-acordes-ocultos',
  'todoscreenqueelninodeltamboresunvillancicomedievalperoloescribioen1941unaprofesorabajounnombrefalso': 'harry-simeone-chorale-the-little-drummer-boy-acordes-ocultos',
  'jose-luis-perales-cancion-para-la-navidad-acordes-ocultos': 'jose-luis-perales-cancion-para-la-navidad-acordes-ocultos',
  'jose-luis-perales-cancion-para-la-navidad-acordes-ocultos-tiktok': 'jose-luis-perales-cancion-para-la-navidad-acordes-ocultos',
  'jose-luis-perales-cancion-para-la-navidad': 'jose-luis-perales-cancion-para-la-navidad-acordes-ocultos',
  'cancion-para-la-navidad': 'jose-luis-perales-cancion-para-la-navidad-acordes-ocultos',
  'el-villancico-que-no-le-canta-a-los-regalos-sino-a-quienes-pasan-la-nochebuena-solos-en-el-mar-en-un-hospital-o-en-la-guerra': 'jose-luis-perales-cancion-para-la-navidad-acordes-ocultos',
  'elvillancicoquenolecantaalosregalossinoaquienespasanlanochebuenasolosenelmarenunhospitaloenlaguerra': 'jose-luis-perales-cancion-para-la-navidad-acordes-ocultos',
  'judy-garland-have-yourself-a-merry-little-christmas-acordes-ocultos': 'judy-garland-have-yourself-a-merry-little-christmas-acordes-ocultos',
  'judy-garland-have-yourself-a-merry-little-christmas-acordes-ocultos-tiktok': 'judy-garland-have-yourself-a-merry-little-christmas-acordes-ocultos',
  'judy-garland-have-yourself-a-merry-little-christmas': 'judy-garland-have-yourself-a-merry-little-christmas-acordes-ocultos',
  'have-yourself-a-merry-little-christmas': 'judy-garland-have-yourself-a-merry-little-christmas-acordes-ocultos',
  'la-letra-original-de-este-clasico-navideno-era-tan-desgarradora-que-judy-garland-se-nego-a-cantarla': 'judy-garland-have-yourself-a-merry-little-christmas-acordes-ocultos',
  'laletraoriginaldeesteclasiconavidenoeratandesgarradoraquejudygarlandsenegoacantarla': 'judy-garland-have-yourself-a-merry-little-christmas-acordes-ocultos',
  'jose-feliciano-feliz-navidad-acordes-ocultos': 'jose-feliciano-feliz-navidad-acordes-ocultos',
  'jose-feliciano-feliz-navidad-acordes-ocultos-tiktok': 'jose-feliciano-feliz-navidad-acordes-ocultos',
  'jose-feliciano-feliz-navidad': 'jose-feliciano-feliz-navidad-acordes-ocultos',
  'feliz-navidad': 'jose-feliciano-feliz-navidad-acordes-ocultos',
  'la-cancion-navidena-escrita-en-diez-minutos-por-un-joven-ciego-que-extranaba-su-isla-en-pleno-verano': 'jose-feliciano-feliz-navidad-acordes-ocultos',
  'lacancionnavidenaescritaendiezminutosporunjovenciegoqueextranabasuislaenplenoverano': 'jose-feliciano-feliz-navidad-acordes-ocultos',
  'bing-crosby-white-christmas-acordes-ocultos': 'bing-crosby-white-christmas-acordes-ocultos',
  'bing-crosby-white-christmas-acordes-ocultos-tiktok': 'bing-crosby-white-christmas-acordes-ocultos',
  'bing-crosby-white-christmas': 'bing-crosby-white-christmas-acordes-ocultos',
  'white-christmas': 'bing-crosby-white-christmas-acordes-ocultos',
  'el-villancico-mas-vendido-de-la-historia-nacio-del-duelo-secreto-de-un-padre-cuyo-bebe-murio-el-dia-de-navidad': 'bing-crosby-white-christmas-acordes-ocultos',
  'elvillancicomasvendidodelahistorianaciodelduelosecretodeunpadrecuyobebemurioeldiadenavidad': 'bing-crosby-white-christmas-acordes-ocultos',
  'la-rondallita-mi-burrito-sabanero-acordes-ocultos': 'la-rondallita-mi-burrito-sabanero-acordes-ocultos',
  'la-rondallita-mi-burrito-sabanero-acordes-ocultos-tiktok': 'la-rondallita-mi-burrito-sabanero-acordes-ocultos',
  'la-rondallita-mi-burrito-sabanero': 'la-rondallita-mi-burrito-sabanero-acordes-ocultos',
  'mi-burrito-sabanero': 'la-rondallita-mi-burrito-sabanero-acordes-ocultos',
  'el-nino-de-8-anos-cuya-voz-suena-cada-navidad-en-millones-de-hogares-pero-que-nunca-recibio-un-centavo': 'la-rondallita-mi-burrito-sabanero-acordes-ocultos',
  'elninode8anoscuyavozsuenacadanavidadenmillonesdehogaresperoquenuncarecibiouncentavo': 'la-rondallita-mi-burrito-sabanero-acordes-ocultos',
  'frank-sinatra-my-way-catedrales-de-leyenda': 'frank-sinatra-my-way-catedrales-de-leyenda',
  'frank-sinatra-my-way-catedrales-de-leyenda-tiktok': 'frank-sinatra-my-way-catedrales-de-leyenda',
  'frank-sinatra-my-way': 'frank-sinatra-my-way-catedrales-de-leyenda',
  'my-way': 'frank-sinatra-my-way-catedrales-de-leyenda',
  'perdio-la-voz-los-contratos-y-el-respeto-de-hollywood-pero-volvio-para-cantar-el-himno-definitivo-de-su-vida': 'frank-sinatra-my-way-catedrales-de-leyenda',
  'perdiolavozloscontratosyelrespetodehollywoodperovolvioparacantarelhimnodefinitivodesuvida': 'frank-sinatra-my-way-catedrales-de-leyenda',
  'palito-ortega-por-muchas-razones-te-quiero-catedrales-de-leyenda': 'palito-ortega-por-muchas-razones-te-quiero-catedrales-de-leyenda',
  'palito-ortega-por-muchas-razones-te-quiero-catedrales-de-leyenda-tiktok': 'palito-ortega-por-muchas-razones-te-quiero-catedrales-de-leyenda',
  'palito-ortega-por-muchas-razones-te-quiero': 'palito-ortega-por-muchas-razones-te-quiero-catedrales-de-leyenda',
  'por-muchas-razones-te-quiero': 'palito-ortega-por-muchas-razones-te-quiero-catedrales-de-leyenda',
  'vendia-cafe-en-la-puerta-de-la-television-lo-perdio-todo-por-traer-a-sinatra-y-salvo-a-charly-garcia': 'palito-ortega-por-muchas-razones-te-quiero-catedrales-de-leyenda',
  'vendiacafeenlapuertadelatelevisionloperdiotodoportraerasinatraysalvoacharlygarcia': 'palito-ortega-por-muchas-razones-te-quiero-catedrales-de-leyenda',
  'the-mamas-and-the-papas-monday-monday-acordes-ocultos': 'the-mamas-and-the-papas-monday-monday-acordes-ocultos',
  'the-mamas-and-the-papas-monday-monday-acordes-ocultos-tiktok': 'the-mamas-and-the-papas-monday-monday-acordes-ocultos',
  'the-mamas-and-the-papas-monday-monday': 'the-mamas-and-the-papas-monday-monday-acordes-ocultos',
  'monday-monday': 'the-mamas-and-the-papas-monday-monday-acordes-ocultos',
  'la-cancion-que-casi-toda-la-banda-odio-y-que-termino-siendo-su-unico-numero-uno': 'the-mamas-and-the-papas-monday-monday-acordes-ocultos',
  'lacancionquecasitodalabandaodioyqueterminosiendosuuniconumerouno': 'the-mamas-and-the-papas-monday-monday-acordes-ocultos',
  'aphrodites-child-rain-and-tears-acordes-ocultos': 'aphrodites-child-rain-and-tears-acordes-ocultos',
  'aphrodites-child-rain-and-tears-acordes-ocultos-tiktok': 'aphrodites-child-rain-and-tears-acordes-ocultos',
  'aphrodites-child-rain-and-tears': 'aphrodites-child-rain-and-tears-acordes-ocultos',
  'rain-and-tears': 'aphrodites-child-rain-and-tears-acordes-ocultos',
  'huyeron-de-una-dictadura-les-cerraron-la-frontera-y-atrapados-en-paris-crearon-rain-and-tears': 'aphrodites-child-rain-and-tears-acordes-ocultos',
  'huyerondeunadictaduralescerraronlafronterayatrapadosenpariscrearonrainandtears': 'aphrodites-child-rain-and-tears-acordes-ocultos',
  'barbra-streisand-the-way-we-were-catedrales-de-leyenda': 'barbra-streisand-the-way-we-were-catedrales-de-leyenda',
  'barbra-streisand-the-way-we-were-catedrales-de-leyenda-tiktok': 'barbra-streisand-the-way-we-were-catedrales-de-leyenda',
  'barbra-streisand-the-way-we-were': 'barbra-streisand-the-way-we-were-catedrales-de-leyenda',
  'the-way-we-were': 'barbra-streisand-the-way-we-were-catedrales-de-leyenda',
  'le-dijeron-que-no-era-lo-bastante-bonita-para-triunfar-y-termino-siendo-leyenda-en-seis-decadas': 'barbra-streisand-the-way-we-were-catedrales-de-leyenda',
  'ledijeronquenoeralobastantebonitaparatriunfaryterminosiendoleyendaenseisdecadas': 'barbra-streisand-the-way-we-were-catedrales-de-leyenda',
  'juan-gabriel-siempre-en-mi-mente-catedrales-de-leyenda': 'juan-gabriel-siempre-en-mi-mente-catedrales-de-leyenda',
  'juan-gabriel-siempre-en-mi-mente-catedrales-de-leyenda-tiktok': 'juan-gabriel-siempre-en-mi-mente-catedrales-de-leyenda',
  'juan-gabriel-siempre-en-mi-mente': 'juan-gabriel-siempre-en-mi-mente-catedrales-de-leyenda',
  'siempre-en-mi-mente': 'juan-gabriel-siempre-en-mi-mente-catedrales-de-leyenda',
  'el-nino-de-internado-y-preso-inocente-que-conquisto-el-palacio-de-bellas-artes': 'juan-gabriel-siempre-en-mi-mente-catedrales-de-leyenda',
  'elninodeinternadoypresoinocentequeconquistoelpalaciodebellasartes': 'juan-gabriel-siempre-en-mi-mente-catedrales-de-leyenda',
  'al-stewart-year-of-the-cat-acordes-ocultos': 'al-stewart-year-of-the-cat-acordes-ocultos',
  'al-stewart-year-of-the-cat-acordes-ocultos-tiktok': 'al-stewart-year-of-the-cat-acordes-ocultos',
  'al-stewart-year-of-the-cat': 'al-stewart-year-of-the-cat-acordes-ocultos',
  'year-of-the-cat': 'al-stewart-year-of-the-cat-acordes-ocultos',
  'el-clasico-de-los-70-que-nacio-de-la-tristeza-oculta-de-un-comediante-en-el-escenario': 'al-stewart-year-of-the-cat-acordes-ocultos',
  'elclasicodelos70quenaciodelatristezaocultadeuncomedianteenelescenario': 'al-stewart-year-of-the-cat-acordes-ocultos',
  'camilo-sesto-algo-de-mi-acordes-ocultos': 'camilo-sesto-algo-de-mi-acordes-ocultos',
  'camilo-sesto-algo-de-mi-acordes-ocultos-tiktok': 'camilo-sesto-algo-de-mi-acordes-ocultos',
  'camilo-sesto-algo-de-mi': 'camilo-sesto-algo-de-mi-acordes-ocultos',
  'algo-de-mi': 'camilo-sesto-algo-de-mi-acordes-ocultos',
  'el-joven-que-vendia-cuadros-en-el-rastro-antes-de-cambiar-su-destino-con-algo-de-mi': 'camilo-sesto-algo-de-mi-acordes-ocultos',
  'eljovenquevendiacuadrosenelrastroantesdecambiarsudestinoconalgodemi': 'camilo-sesto-algo-de-mi-acordes-ocultos',
  'elvis-presley-always-on-my-mind-acordes-ocultos': 'elvis-presley-always-on-my-mind-acordes-ocultos',
  'elvis-presley-always-on-my-mind-acordes-ocultos-tiktok': 'elvis-presley-always-on-my-mind-acordes-ocultos',
  'elvis-presley-always-on-my-mind': 'elvis-presley-always-on-my-mind-acordes-ocultos',
  'always-on-my-mind': 'elvis-presley-always-on-my-mind-acordes-ocultos',
  'la-confesion-que-elvis-presley-grabo-cinco-semanas-despues-de-que-priscilla-lo-dejara': 'elvis-presley-always-on-my-mind-acordes-ocultos',
  'laconfesionqueelvispresleygrabocincosemanasdespuesdequepriscillalodejara': 'elvis-presley-always-on-my-mind-acordes-ocultos',
  'looking-glass-brandy-historia-en-los-acordes': 'looking-glass-brandy-historia-en-los-acordes',
  'looking-glass-brandy-historia-en-los-acordes-tiktok': 'looking-glass-brandy-historia-en-los-acordes',
  'looking-glass-brandy': 'looking-glass-brandy-historia-en-los-acordes',
  'brandy-youre-a-fine-girl': 'looking-glass-brandy-historia-en-los-acordes',
  'la-mujer-que-espero-toda-su-vida-a-un-marinero-cuyo-verdadero-amor-era-el-mar': 'looking-glass-brandy-historia-en-los-acordes',
  'lamujerqueesperotodasuvidaaunmarinerocuyoverdaderoamoreraelmar': 'looking-glass-brandy-historia-en-los-acordes',
  'mercedes-sosa-cancion-con-todos-acordes-ocultos': 'mercedes-sosa-cancion-con-todos-acordes-ocultos',
  'mercedes-sosa-cancion-con-todos-acordes-ocultos-tiktok': 'mercedes-sosa-cancion-con-todos-acordes-ocultos',
  'mercedes-sosa-cancion-con-todos': 'mercedes-sosa-cancion-con-todos-acordes-ocultos',
  'cancion-con-todos': 'mercedes-sosa-cancion-con-todos-acordes-ocultos',
  'la-cancion-prohibida-por-las-dictaduras-que-unio-a-toda-america-latina-sin-tener-bandera-ni-fronteras': 'mercedes-sosa-cancion-con-todos-acordes-ocultos',
  'lacancionprohibidaporlasdictadurasqueunioatodaamericalatinasintenerbanderanifronteras': 'mercedes-sosa-cancion-con-todos-acordes-ocultos',
  'boy-george-the-crying-game-acordes-ocultos': 'boy-george-the-crying-game-acordes-ocultos',
  'boy-george-the-crying-game-acordes-ocultos-tiktok': 'boy-george-the-crying-game-acordes-ocultos',
  'boy-george-the-crying-game': 'boy-george-the-crying-game-acordes-ocultos',
  'the-crying-game': 'boy-george-the-crying-game-acordes-ocultos',
  'la-cancion-de-1964-que-pet-shop-boys-rescataron-para-salvar-la-carrera-de-boy-george-cuando-todos-lo-daban-por-perdido': 'boy-george-the-crying-game-acordes-ocultos',
  'lacancionde1964quepetshopboysrescataronparasalvarlacarreradeboygeorgecuandotodoslodabanporperdido': 'boy-george-the-crying-game-acordes-ocultos',
  'binomio-de-oro-nina-bonita-acordes-ocultos': 'binomio-de-oro-nina-bonita-acordes-ocultos',
  'binomio-de-oro-nina-bonita-acordes-ocultos-tiktok': 'binomio-de-oro-nina-bonita-acordes-ocultos',
  'binomio-de-oro-nina-bonita': 'binomio-de-oro-nina-bonita-acordes-ocultos',
  'nina-bonita': 'binomio-de-oro-nina-bonita-acordes-ocultos',
  'la-cancion-que-nacio-por-una-desconocida-se-perdio-en-un-estudio-y-conquisto-a-toda-latinoamerica': 'binomio-de-oro-nina-bonita-acordes-ocultos',
  'lacancionquenacioporunadesconocidaseperdioenunestudioyconquistoatodalatinoamerica': 'binomio-de-oro-nina-bonita-acordes-ocultos',
  'hombres-g-devuelveme-a-mi-chica-acordes-ocultos': 'hombres-g-devuelveme-a-mi-chica-acordes-ocultos',
  'hombres-g-devuelveme-a-mi-chica-acordes-ocultos-tiktok': 'hombres-g-devuelveme-a-mi-chica-acordes-ocultos',
  'hombres-g-devuelveme-a-mi-chica': 'hombres-g-devuelveme-a-mi-chica-acordes-ocultos',
  'devuelveme-a-mi-chica': 'hombres-g-devuelveme-a-mi-chica-acordes-ocultos',
  'la-cancion-de-venganza-que-david-summers-escribio-en-10-dias-para-incomodar-a-su-exnovia-en-primera-fila': 'hombres-g-devuelveme-a-mi-chica-acordes-ocultos',
  'lacanciondevenganzaquedavidsummersescribioen10diasparaincomodarasuexnoviaenprimerafila': 'hombres-g-devuelveme-a-mi-chica-acordes-ocultos',
  'selena-dreaming-of-you-acordes-ocultos': 'selena-dreaming-of-you-acordes-ocultos',
  'selena-dreaming-of-you-acordes-ocultos-tiktok': 'selena-dreaming-of-you-acordes-ocultos',
  'selena-dreaming-of-you': 'selena-dreaming-of-you-acordes-ocultos',
  'dreaming-of-you': 'selena-dreaming-of-you-acordes-ocultos',
  'la-cancion-que-selena-grabo-26-dias-antes-de-morir-y-que-nunca-pudo-escuchar-terminada': 'selena-dreaming-of-you-acordes-ocultos',
  'lacancionqueselenagrabo26diasantesdemoriryquenuncapudoescucharterminada': 'selena-dreaming-of-you-acordes-ocultos',
  'the-moody-blues-nights-in-white-satin-acordes-ocultos': 'the-moody-blues-nights-in-white-satin-acordes-ocultos',
  'the-moody-blues-nights-in-white-satin-acordes-ocultos-tiktok': 'the-moody-blues-nights-in-white-satin-acordes-ocultos',
  'the-moody-blues-nights-in-white-satin': 'the-moody-blues-nights-in-white-satin-acordes-ocultos',
  'nights-in-white-satin': 'the-moody-blues-nights-in-white-satin-acordes-ocultos',
  'el-joven-de-19-anos-que-escribio-nights-in-white-satin-sobre-unas-sabanas-regaladas-y-su-disquera-la-rechazo': 'the-moody-blues-nights-in-white-satin-acordes-ocultos',
  'eljovende19anosqueescribionightsinwhitesatinsobreunassabanasregaladasysudisqueralarechazo': 'the-moody-blues-nights-in-white-satin-acordes-ocultos',
  'heart-barracuda-acordes-ocultos': 'heart-barracuda-acordes-ocultos',
  'heart-barracuda-acordes-ocultos-tiktok': 'heart-barracuda-acordes-ocultos',
  'heart-barracuda': 'heart-barracuda-acordes-ocultos',
  'barracuda': 'heart-barracuda-acordes-ocultos',
  'la-mentira-de-su-propia-disquera-que-desato-la-furia-de-barracuda-de-heart': 'heart-barracuda-acordes-ocultos',
  'lamentiradesupropiadisqueraquedesatolafuriadebarracudadeheart': 'heart-barracuda-acordes-ocultos',
  'the-shirelles-will-you-love-me-tomorrow-acordes-ocultos': 'the-shirelles-will-you-love-me-tomorrow-acordes-ocultos',
  'the-shirelles-will-you-love-me-tomorrow-acordes-ocultos-tiktok': 'the-shirelles-will-you-love-me-tomorrow-acordes-ocultos',
  'the-shirelles-will-you-love-me-tomorrow': 'the-shirelles-will-you-love-me-tomorrow-acordes-ocultos',
  'will-you-love-me-tomorrow': 'the-shirelles-will-you-love-me-tomorrow-acordes-ocultos',
  'la-cancion-prohibida-que-llevo-a-the-shirelles-a-hacer-historia-en-1961': 'the-shirelles-will-you-love-me-tomorrow-acordes-ocultos',
  'lacancionprohibidaquellevoatheshirellesahacerhistoriaen1961': 'the-shirelles-will-you-love-me-tomorrow-acordes-ocultos',
  'simon-garfunkel-homeward-bound-acordes-ocultos': 'simon-garfunkel-homeward-bound-acordes-ocultos',
  'simon-garfunkel-homeward-bound-acordes-ocultos-tiktok': 'simon-garfunkel-homeward-bound-acordes-ocultos',
  'simon-garfunkel-homeward-bound': 'simon-garfunkel-homeward-bound-acordes-ocultos',
  'homeward-bound': 'simon-garfunkel-homeward-bound-acordes-ocultos',
  'la-estacion-de-tren-inglesa-donde-nacio-homeward-bound': 'simon-garfunkel-homeward-bound-acordes-ocultos',
  'laestaciondetreninglesadondenaciohomewardbound': 'simon-garfunkel-homeward-bound-acordes-ocultos',
  'el-ultimo-de-la-fila-insurreccion-acordes-ocultos': 'el-ultimo-de-la-fila-insurreccion-acordes-ocultos',
  'el-ultimo-de-la-fila-insurreccion-acordes-ocultos-tiktok': 'el-ultimo-de-la-fila-insurreccion-acordes-ocultos',
  'el-ultimo-de-la-fila-insurreccion': 'el-ultimo-de-la-fila-insurreccion-acordes-ocultos',
  'insurreccion': 'el-ultimo-de-la-fila-insurreccion-acordes-ocultos',
  'la-historia-real-detras-de-insurreccion-de-el-ultimo-de-la-fila': 'el-ultimo-de-la-fila-insurreccion-acordes-ocultos',
  'lahistoriarealdetrasdeinsurrecciondeelultimodelafila': 'el-ultimo-de-la-fila-insurreccion-acordes-ocultos',
  'nightwish-higher-than-hope-acordes-ocultos': 'nightwish-higher-than-hope-acordes-ocultos',
  'nightwish-higher-than-hope-acordes-ocultos-tiktok': 'nightwish-higher-than-hope-acordes-ocultos',
  'nightwish-higher-than-hope': 'nightwish-higher-than-hope-acordes-ocultos',
  'higher-than-hope': 'nightwish-higher-than-hope-acordes-ocultos',
  'la-voz-real-que-nightwish-inmortalizo-en-higher-than-hope': 'nightwish-higher-than-hope-acordes-ocultos',
  'lavozrealquenightwishinmortalizoenhigherthanhope': 'nightwish-higher-than-hope-acordes-ocultos',
  'jim-croce-ill-have-to-say-i-love-you-in-a-song-acordes-ocultos': 'jim-croce-ill-have-to-say-i-love-you-in-a-song-acordes-ocultos',
  'jim-croce-ill-have-to-say-i-love-you-in-a-song-acordes-ocultos-tiktok': 'jim-croce-ill-have-to-say-i-love-you-in-a-song-acordes-ocultos',
  'jim-croce-ill-have-to-say-i-love-you-in-a-song': 'jim-croce-ill-have-to-say-i-love-you-in-a-song-acordes-ocultos',
  'ill-have-to-say-i-love-you-in-a-song': 'jim-croce-ill-have-to-say-i-love-you-in-a-song-acordes-ocultos',
  'la-pelea-de-madrugada-donde-nacio-ill-have-to-say-i-love-you-in-a-song': 'jim-croce-ill-have-to-say-i-love-you-in-a-song-acordes-ocultos',
  'lapeleademadrugadadondenacioillhavetosayiloveyouinasong': 'jim-croce-ill-have-to-say-i-love-you-in-a-song-acordes-ocultos',
  'sam-cooke-a-change-is-gonna-come-acordes-ocultos': 'sam-cooke-a-change-is-gonna-come-acordes-ocultos',
  'sam-cooke-a-change-is-gonna-come-acordes-ocultos-tiktok': 'sam-cooke-a-change-is-gonna-come-acordes-ocultos',
  'sam-cooke-a-change-is-gonna-come': 'sam-cooke-a-change-is-gonna-come-acordes-ocultos',
  'a-change-is-gonna-come': 'sam-cooke-a-change-is-gonna-come-acordes-ocultos',
  'la-noche-en-luisiana-que-dio-vida-a-a-change-is-gonna-come-de-sam-cooke': 'sam-cooke-a-change-is-gonna-come-acordes-ocultos',
  'lanocheenluisianaquediovidaaachangeisgonnacamedesamcooke': 'sam-cooke-a-change-is-gonna-come-acordes-ocultos',
  'prisma-de-color-de-rosa-acordes-ocultos': 'prisma-de-color-de-rosa-acordes-ocultos',
  'prisma-de-color-de-rosa-acordes-ocultos-tiktok': 'prisma-de-color-de-rosa-acordes-ocultos',
  'prisma-de-color-de-rosa': 'prisma-de-color-de-rosa-acordes-ocultos',
  'de-color-de-rosa': 'prisma-de-color-de-rosa-acordes-ocultos',
  'el-regalo-de-xv-anos-detras-de-de-color-de-rosa-de-prisma': 'prisma-de-color-de-rosa-acordes-ocultos',
  'elregalodexvanosdetrasdedecolorderosadeprisma': 'prisma-de-color-de-rosa-acordes-ocultos',
  'boston-more-than-a-feeling-acordes-ocultos': 'boston-more-than-a-feeling-acordes-ocultos',
  'boston-more-than-a-feeling-acordes-ocultos-tiktok': 'boston-more-than-a-feeling-acordes-ocultos',
  'boston-more-than-a-feeling': 'boston-more-than-a-feeling-acordes-ocultos',
  'more-than-a-feeling': 'boston-more-than-a-feeling-acordes-ocultos',
  'el-disco-millonario-que-boston-grabo-a-escondidas-en-un-sotano': 'boston-more-than-a-feeling-acordes-ocultos',
  'eldiscomillonarioquebostongraboaescondidasenunsotano': 'boston-more-than-a-feeling-acordes-ocultos',
  'mocedades-tomame-o-dejame-historia-en-los-acordes': 'mocedades-tomame-o-dejame-historia-en-los-acordes',
  'mocedades-tomame-o-dejame-historia-en-los-acordes-tiktok': 'mocedades-tomame-o-dejame-historia-en-los-acordes',
  'mocedades-tomame-o-dejame': 'mocedades-tomame-o-dejame-historia-en-los-acordes',
  'tomame-o-dejame': 'mocedades-tomame-o-dejame-historia-en-los-acordes',
  'la-mujer-que-enfrento-la-traicion-en-silencio-antes-del-amanecer': 'mocedades-tomame-o-dejame-historia-en-los-acordes',
  'lamujerqueenfrentolatraicionensilencioantesdelamanecer': 'mocedades-tomame-o-dejame-historia-en-los-acordes',
  'jose-luis-perales-que-canten-los-ninos-acordes-ocultos': 'jose-luis-perales-que-canten-los-ninos-acordes-ocultos',
  'jose-luis-perales-que-canten-los-ninos-acordes-ocultos-tiktok': 'jose-luis-perales-que-canten-los-ninos-acordes-ocultos',
  'jose-luis-perales-que-canten-los-ninos': 'jose-luis-perales-que-canten-los-ninos-acordes-ocultos',
  'que-canten-los-ninos': 'jose-luis-perales-que-canten-los-ninos-acordes-ocultos',
  'la-promesa-de-jose-luis-perales-que-convirtio-que-canten-los-ninos-en-un-refugio-real': 'jose-luis-perales-que-canten-los-ninos-acordes-ocultos',
  'lapromesadejoseluisperalesqueconvirtioquecantenlosninosenunrefugioreal': 'jose-luis-perales-que-canten-los-ninos-acordes-ocultos',
  'mecano-el-7-de-septiembre-acordes-ocultos': 'mecano-el-7-de-septiembre-acordes-ocultos',
  'mecano-el-7-de-septiembre-acordes-ocultos-tiktok': 'mecano-el-7-de-septiembre-acordes-ocultos',
  'mecano-el-7-de-septiembre': 'mecano-el-7-de-septiembre-acordes-ocultos',
  'el-7-de-septiembre': 'mecano-el-7-de-septiembre-acordes-ocultos',
  'el-pacto-de-amor-real-detras-de-el-7-de-septiembre-de-mecano': 'mecano-el-7-de-septiembre-acordes-ocultos',
  'elpactodeamorrealdetrasdeel7deseptiembredemecano': 'mecano-el-7-de-septiembre-acordes-ocultos',
  'cat-stevens-wild-world-acordes-ocultos': 'cat-stevens-wild-world-acordes-ocultos',
  'cat-stevens-wild-world-acordes-ocultos-tiktok': 'cat-stevens-wild-world-acordes-ocultos',
  'cat-stevens-wild-world': 'cat-stevens-wild-world-acordes-ocultos',
  'wild-world': 'cat-stevens-wild-world-acordes-ocultos',
  'la-despedida-real-detras-de-wild-world-de-cat-stevens': 'cat-stevens-wild-world-acordes-ocultos',
  'ladespedidarealdetrasdewildworlddecatstevens': 'cat-stevens-wild-world-acordes-ocultos',
  'sam-cooke-chain-gang-acordes-ocultos': 'sam-cooke-chain-gang-acordes-ocultos',
  'sam-cooke-chain-gang-acordes-ocultos-tiktok': 'sam-cooke-chain-gang-acordes-ocultos',
  'sam-cooke-chain-gang': 'sam-cooke-chain-gang-acordes-ocultos',
  'chain-gang': 'sam-cooke-chain-gang-acordes-ocultos',
  'el-encuentro-en-la-carretera-que-inspiro-chain-gang-de-sam-cooke': 'sam-cooke-chain-gang-acordes-ocultos',
  'elencuentroenlacarreteraqueinspirochaingangdesamcooke': 'sam-cooke-chain-gang-acordes-ocultos',
  'joan-manuel-serrat-cantares-acordes-ocultos': 'joan-manuel-serrat-cantares-acordes-ocultos',
  'joan-manuel-serrat-cantares-acordes-ocultos-tiktok': 'joan-manuel-serrat-cantares-acordes-ocultos',
  'joan-manuel-serrat-cantares': 'joan-manuel-serrat-cantares-acordes-ocultos',
  'cantares': 'joan-manuel-serrat-cantares-acordes-ocultos',
  'el-disco-vetado-con-el-que-serrat-desafio-a-la-dictadura': 'joan-manuel-serrat-cantares-acordes-ocultos',
  'eldiscovetadoconelqueserratdesafioaladictadura': 'joan-manuel-serrat-cantares-acordes-ocultos',
  'joan-manuel-serrat-para-la-libertad-acordes-ocultos': 'joan-manuel-serrat-para-la-libertad-acordes-ocultos',
  'joan-manuel-serrat-para-la-libertad-acordes-ocultos-tiktok': 'joan-manuel-serrat-para-la-libertad-acordes-ocultos',
  'joan-manuel-serrat-para-la-libertad': 'joan-manuel-serrat-para-la-libertad-acordes-ocultos',
  'para-la-libertad': 'joan-manuel-serrat-para-la-libertad-acordes-ocultos',
  'paralalibertad': 'joan-manuel-serrat-para-la-libertad-acordes-ocultos',
  'el-poeta-silenciado-que-joan-manuel-serrat-devolvio-a-la-vida-en-para-la-libertad': 'joan-manuel-serrat-para-la-libertad-acordes-ocultos',
  'elpoetasilenciadoquejoanmanuelserratdevolvioalavidaenparalalibertad': 'joan-manuel-serrat-para-la-libertad-acordes-ocultos',
  'ub40-red-red-wine-acordes-ocultos': 'ub40-red-red-wine-acordes-ocultos',
  'ub40-red-red-wine-acordes-ocultos-tiktok': 'ub40-red-red-wine-acordes-ocultos',
  'ub40-red-red-wine': 'ub40-red-red-wine-acordes-ocultos',
  'red-red-wine': 'ub40-red-red-wine-acordes-ocultos',
  'redredwine': 'ub40-red-red-wine-acordes-ocultos',
  'el-malentendido-que-convirtio-una-balada-triste-en-el-reggae-mas-famoso-de-ub40': 'ub40-red-red-wine-acordes-ocultos',
  'elmalentendidoqueconvirtiounabaladatristeenelreggaemasfamosodeub40': 'ub40-red-red-wine-acordes-ocultos',
  'neil-diamond-sweet-caroline-acordes-ocultos': 'neil-diamond-sweet-caroline-acordes-ocultos',
  'neil-diamond-sweet-caroline-acordes-ocultos-tiktok': 'neil-diamond-sweet-caroline-acordes-ocultos',
  'neil-diamond-sweet-caroline': 'neil-diamond-sweet-caroline-acordes-ocultos',
  'sweet-caroline': 'neil-diamond-sweet-caroline-acordes-ocultos',
  'sweetcaroline': 'neil-diamond-sweet-caroline-acordes-ocultos',
  'el-secreto-detras-de-sweet-caroline-y-el-dia-que-abrazo-a-toda-una-ciudad-herida': 'neil-diamond-sweet-caroline-acordes-ocultos',
  'elsecretodetrasdesweetcarolineyeldiaqueabrazoatodaunaciudadherida': 'neil-diamond-sweet-caroline-acordes-ocultos',
  'jose-luis-perales-celos-de-mi-guitarra-acordes-ocultos': 'jose-luis-perales-celos-de-mi-guitarra-acordes-ocultos',
  'jose-luis-perales-celos-de-mi-guitarra-acordes-ocultos-tiktok': 'jose-luis-perales-celos-de-mi-guitarra-acordes-ocultos',
  'jose-luis-perales-celos-de-mi-guitarra': 'jose-luis-perales-celos-de-mi-guitarra-acordes-ocultos',
  'celos-de-mi-guitarra': 'jose-luis-perales-celos-de-mi-guitarra-acordes-ocultos',
  'celosdemiguitarra': 'jose-luis-perales-celos-de-mi-guitarra-acordes-ocultos',
  'el-delineante-timido-que-no-queria-cantar-y-cambio-su-destino-con-celos-de-mi-guitarra': 'jose-luis-perales-celos-de-mi-guitarra-acordes-ocultos',
  'eldelineantetimidoquenoqueriacantarycambiosudestinoconcelosdemiguitarra': 'jose-luis-perales-celos-de-mi-guitarra-acordes-ocultos',
  'don-mclean-american-pie-acordes-ocultos': 'don-mclean-american-pie-acordes-ocultos',
  'don-mclean-american-pie-acordes-ocultos-tiktok': 'don-mclean-american-pie-acordes-ocultos',
  'don-mclean-american-pie': 'don-mclean-american-pie-acordes-ocultos',
  'american-pie': 'don-mclean-american-pie-acordes-ocultos',
  'americanpie': 'don-mclean-american-pie-acordes-ocultos',
  'el-nino-repartidor-de-periodicos-que-escribio-american-pie-el-dia-que-murio-la-musica': 'don-mclean-american-pie-acordes-ocultos',
  'elninorepartidordeperiodicosqueescribioamericanpieeldiaquemuriolamusica': 'don-mclean-american-pie-acordes-ocultos',
  'soraya-de-repente-destellos-de-gloria': 'soraya-de-repente-destellos-de-gloria',
  'soraya-de-repente-destellos-de-gloria-tiktok': 'soraya-de-repente-destellos-de-gloria',
  'soraya-de-repente': 'soraya-de-repente-destellos-de-gloria',
  'de-repente': 'soraya-de-repente-destellos-de-gloria',
  'derepente': 'soraya-de-repente-destellos-de-gloria',
  'la-cantautora-que-enfrento-el-cancer-con-una-guitarra-y-dejo-su-luz-en-de-repente': 'soraya-de-repente-destellos-de-gloria',
  'lacantautoraqueenfrentoelcancerconunaguitarraydejosuluzenderepente': 'soraya-de-repente-destellos-de-gloria',
  'amanda-miguel-el-me-mintio-acordes-ocultos': 'amanda-miguel-el-me-mintio-acordes-ocultos',
  'amanda-miguel-el-me-mintio-acordes-ocultos-tiktok': 'amanda-miguel-el-me-mintio-acordes-ocultos',
  'amanda-miguel-el-me-mintio': 'amanda-miguel-el-me-mintio-acordes-ocultos',
  'el-me-mintio': 'amanda-miguel-el-me-mintio-acordes-ocultos',
  'elmemintio': 'amanda-miguel-el-me-mintio-acordes-ocultos',
  'la-confesion-real-detras-de-el-me-mintio-que-amanda-miguel-y-diego-verdaguer-guardaron-durante-anos': 'amanda-miguel-el-me-mintio-acordes-ocultos',
  'laconfesionrealdetrasdeelmemintioqueamandamiguelydiegoverdaguerquardaronduranteanos': 'amanda-miguel-el-me-mintio-acordes-ocultos',
  'laconfesionrealdetrasdeelmemintioqueamandamiguelydiegoverdaguerguardaronduranteanos': 'amanda-miguel-el-me-mintio-acordes-ocultos',
  'donna-summer-love-to-love-you-baby-acordes-ocultos': 'donna-summer-love-to-love-you-baby-acordes-ocultos',
  'donna-summer-love-to-love-you-baby-acordes-ocultos-tiktok': 'donna-summer-love-to-love-you-baby-acordes-ocultos',
  'donna-summer-love-to-love-you-baby': 'donna-summer-love-to-love-you-baby-acordes-ocultos',
  'love-to-love-you-baby': 'donna-summer-love-to-love-you-baby-acordes-ocultos',
  'lovetoloveyoubaby': 'donna-summer-love-to-love-you-baby-acordes-ocultos',
  'la-reina-del-disco-que-casi-no-sobrevive-a-su-propia-cancion': 'donna-summer-love-to-love-you-baby-acordes-ocultos',
  'lareinadeldiscoquecasinosobreviveasupropiacancion': 'donna-summer-love-to-love-you-baby-acordes-ocultos',
  'donna-summer-she-works-hard-for-the-money-acordes-ocultos': 'donna-summer-she-works-hard-for-the-money-acordes-ocultos',
  'donna-summer-she-works-hard-for-the-money-acordes-ocultos-tiktok': 'donna-summer-she-works-hard-for-the-money-acordes-ocultos',
  'la-mujer-dormida-en-un-bano-de-lujo-que-inspiro-este-himno-de-donna-summer': 'donna-summer-she-works-hard-for-the-money-acordes-ocultos',
  'lamujerdormidaenunbanodelujoquieninspiroestehimnodedonnasummer': 'donna-summer-she-works-hard-for-the-money-acordes-ocultos',
  'donna-summer-she-works-hard-for-the-money': 'donna-summer-she-works-hard-for-the-money-acordes-ocultos',
  'she-works-hard-for-the-money': 'donna-summer-she-works-hard-for-the-money-acordes-ocultos',
  'sheworkshardforthemoney': 'donna-summer-she-works-hard-for-the-money-acordes-ocultos',
  'pablo-milanes-yo-pisare-las-calles-nuevamente-acordes-ocultos': 'pablo-milanes-yo-pisare-las-calles-nuevamente-acordes-ocultos',
  'pablo-milanes-yo-pisare-las-calles-nuevamente-acordes-ocultos-tiktok': 'pablo-milanes-yo-pisare-las-calles-nuevamente-acordes-ocultos',
  'la-cancion-que-pablo-milanes-escribio-en-diez-minutos-tras-una-noticia-desde-chile': 'pablo-milanes-yo-pisare-las-calles-nuevamente-acordes-ocultos',
  'lacancionquepablomilanesescribioendiezminutostrasunanoticiadesdechile': 'pablo-milanes-yo-pisare-las-calles-nuevamente-acordes-ocultos',
  'pablo-milanes-yo-pisare-las-calles-nuevamente': 'pablo-milanes-yo-pisare-las-calles-nuevamente-acordes-ocultos',
  'yo-pisare-las-calles-nuevamente': 'pablo-milanes-yo-pisare-las-calles-nuevamente-acordes-ocultos',
  'yopisarelascallesnuevamente': 'pablo-milanes-yo-pisare-las-calles-nuevamente-acordes-ocultos',
  'sixto-rodriguez-sugar-man-acordes-ocultos': 'sixto-rodriguez-sugar-man-acordes-ocultos',
  'sixto-rodriguez-sugar-man-acordes-ocultos-tiktok': 'sixto-rodriguez-sugar-man-acordes-ocultos',
  'el-obrero-de-detroit-que-no-sabia-que-era-leyenda-al-otro-lado-del-mundo': 'sixto-rodriguez-sugar-man-acordes-ocultos',
  'elobrerodedetroitquenosabiaqueeraleyendaalotroladodelmundo': 'sixto-rodriguez-sugar-man-acordes-ocultos',
  'sixto-rodriguez-sugar-man': 'sixto-rodriguez-sugar-man-acordes-ocultos',
  'sugar-man': 'sixto-rodriguez-sugar-man-acordes-ocultos',
  'sugarman': 'sixto-rodriguez-sugar-man-acordes-ocultos',
  'harry-chapin-cats-in-the-cradle-acordes-ocultos': 'harry-chapin-cats-in-the-cradle-acordes-ocultos',
  'harry-chapin-cats-in-the-cradle-acordes-ocultos-tiktok': 'harry-chapin-cats-in-the-cradle-acordes-ocultos',
  'la-cancion-que-harry-chapin-escribio-por-miedo-a-perder-la-infancia-de-su-hijo': 'harry-chapin-cats-in-the-cradle-acordes-ocultos',
  'lacancionqueharrychapinescribiopormiedoaperderlainfanciadesuhijo': 'harry-chapin-cats-in-the-cradle-acordes-ocultos',
  'harry-chapin-cats-in-the-cradle': 'harry-chapin-cats-in-the-cradle-acordes-ocultos',
  'cats-in-the-cradle': 'harry-chapin-cats-in-the-cradle-acordes-ocultos',
  'catsinthecradle': 'harry-chapin-cats-in-the-cradle-acordes-ocultos',
  'pink-floyd-wish-you-were-here-acordes-ocultos': 'pink-floyd-wish-you-were-here-acordes-ocultos',
  'pink-floyd-wish-you-were-here-acordes-ocultos-tiktok': 'pink-floyd-wish-you-were-here-acordes-ocultos',
  'el-himno-que-pink-floyd-escribio-cuando-el-exito-los-dejo-completamente-vacios': 'pink-floyd-wish-you-were-here-acordes-ocultos',
  'elhimnoquepinkfloydescribiocuandoelexitolosdejocompletamentevacios': 'pink-floyd-wish-you-were-here-acordes-ocultos',
  'pink-floyd-wish-you-were-here': 'pink-floyd-wish-you-were-here-acordes-ocultos',
  'wish-you-were-here': 'pink-floyd-wish-you-were-here-acordes-ocultos',
  'wishyouwerehere': 'pink-floyd-wish-you-were-here-acordes-ocultos',
  'serge-gainsbourg-jane-birkin-je-t-aime-moi-non-plus-acordes-ocultos': 'serge-gainsbourg-jane-birkin-je-t-aime-moi-non-plus-acordes-ocultos',
  'serge-gainsbourg-jane-birkin-je-t-aime-moi-non-plus-acordes-ocultos-tiktok': 'serge-gainsbourg-jane-birkin-je-t-aime-moi-non-plus-acordes-ocultos',
  'el-suspiro-prohibido-que-desafio-al-vaticano': 'serge-gainsbourg-jane-birkin-je-t-aime-moi-non-plus-acordes-ocultos',
  'elsuspiroprohibidoquedesafioalvaticano': 'serge-gainsbourg-jane-birkin-je-t-aime-moi-non-plus-acordes-ocultos',
  'serge-gainsbourg-jane-birkin-je-t-aime-moi-non-plus': 'serge-gainsbourg-jane-birkin-je-t-aime-moi-non-plus-acordes-ocultos',
  'serge-gainsbourg-je-t-aime-moi-non-plus': 'serge-gainsbourg-jane-birkin-je-t-aime-moi-non-plus-acordes-ocultos',
  'je-t-aime-moi-non-plus': 'serge-gainsbourg-jane-birkin-je-t-aime-moi-non-plus-acordes-ocultos',
  'jetaimemoinonplus': 'serge-gainsbourg-jane-birkin-je-t-aime-moi-non-plus-acordes-ocultos',
  'jetaime': 'serge-gainsbourg-jane-birkin-je-t-aime-moi-non-plus-acordes-ocultos',
  'the-rolling-stones-ruby-tuesday-acordes-ocultos': 'the-rolling-stones-ruby-tuesday-acordes-ocultos',
  'the-rolling-stones-ruby-tuesday-acordes-ocultos-tiktok': 'the-rolling-stones-ruby-tuesday-acordes-ocultos',
  'el-corazon-roto-de-keith-richards-detras-de-ruby-tuesday': 'the-rolling-stones-ruby-tuesday-acordes-ocultos',
  'elcorazonrotodekeithrichardsdetrasderubytuesday': 'the-rolling-stones-ruby-tuesday-acordes-ocultos',
  'the-rolling-stones-ruby-tuesday': 'the-rolling-stones-ruby-tuesday-acordes-ocultos',
  'ruby-tuesday': 'the-rolling-stones-ruby-tuesday-acordes-ocultos',
  'rubytuesday': 'the-rolling-stones-ruby-tuesday-acordes-ocultos',
  'silvio-rodriguez-unicornio-acordes-ocultos': 'silvio-rodriguez-unicornio-acordes-ocultos',
  'silvio-rodriguez-unicornio-acordes-ocultos-tiktok': 'silvio-rodriguez-unicornio-acordes-ocultos',
  'el-secreto-tragico-detras-de-mi-unicornio-azul-que-casi-nadie-conocia': 'silvio-rodriguez-unicornio-acordes-ocultos',
  'elsecretotragicodetrasdemiunicornioazulquecasinadieconocia': 'silvio-rodriguez-unicornio-acordes-ocultos',
  'silvio-rodriguez-unicornio': 'silvio-rodriguez-unicornio-acordes-ocultos',
  'unicornio-azul': 'silvio-rodriguez-unicornio-acordes-ocultos',
  'unicornioazul': 'silvio-rodriguez-unicornio-acordes-ocultos',
  'queen-the-show-must-go-on-acordes-ocultos': 'queen-the-show-must-go-on-acordes-ocultos',
  'queen-the-show-must-go-on-acordes-ocultos-tiktok': 'queen-the-show-must-go-on-acordes-ocultos',
  'apenas-podia-sostenerse-en-pie-cuando-entro-a-grabar-esta-despedida': 'queen-the-show-must-go-on-acordes-ocultos',
  'apenaspodiasostenerseenpiecuandoentroagrabarestadespedida': 'queen-the-show-must-go-on-acordes-ocultos',
  'queen-the-show-must-go-on': 'queen-the-show-must-go-on-acordes-ocultos',
  'the-show-must-go-on': 'queen-the-show-must-go-on-acordes-ocultos',
  'theshowmustgoon': 'queen-the-show-must-go-on-acordes-ocultos',
  'jose-luis-rodriguez-dueno-de-nada-catedrales-de-leyenda': 'jose-luis-rodriguez-dueno-de-nada-catedrales-de-leyenda',
  'jose-luis-rodriguez-dueno-de-nada-catedrales-de-leyenda-tiktok': 'jose-luis-rodriguez-dueno-de-nada-catedrales-de-leyenda',
  'canto-conectado-a-un-tanque-de-oxigeno-cuando-el-aire-ya-lo-abandonaba': 'jose-luis-rodriguez-dueno-de-nada-catedrales-de-leyenda',
  'cantoconectadoauntanquedeoxigenocuandoelaireyaloabandonaba': 'jose-luis-rodriguez-dueno-de-nada-catedrales-de-leyenda',
  'jose-luis-rodriguez-dueno-de-nada': 'jose-luis-rodriguez-dueno-de-nada-catedrales-de-leyenda',
  'dueno-de-nada': 'jose-luis-rodriguez-dueno-de-nada-catedrales-de-leyenda',
  'duenodenada': 'jose-luis-rodriguez-dueno-de-nada-catedrales-de-leyenda',
  'demis-roussos-forever-and-ever-acordes-ocultos': 'demis-roussos-forever-and-ever-acordes-ocultos',
  'demis-roussos-forever-and-ever-acordes-ocultos-tiktok': 'demis-roussos-forever-and-ever-acordes-ocultos',
  'el-secuestro-aereo-donde-la-voz-de-demis-roussos-le-salvo-la-vida': 'demis-roussos-forever-and-ever-acordes-ocultos',
  'elsecuestroaereodondelavozdedemisroussoslesalvolavida': 'demis-roussos-forever-and-ever-acordes-ocultos',
  'demis-roussos-forever-and-ever': 'demis-roussos-forever-and-ever-acordes-ocultos',
  'forever-and-ever': 'demis-roussos-forever-and-ever-acordes-ocultos',
  'foreverandever': 'demis-roussos-forever-and-ever-acordes-ocultos',
  'don-mclean-empty-chairs-acordes-ocultos': 'don-mclean-empty-chairs-acordes-ocultos',
  'don-mclean-empty-chairs-acordes-ocultos-tiktok': 'don-mclean-empty-chairs-acordes-ocultos',
  'la-balada-de-don-mclean-que-hizo-llorar-a-una-joven-en-un-bar-y-dio-origen-a-killing-me-softly': 'don-mclean-empty-chairs-acordes-ocultos',
  'labaladadedonmcleanquehizolloraraunajovenenunbarydioorigenakillingmesoftly': 'don-mclean-empty-chairs-acordes-ocultos',
  'don-mclean-empty-chairs': 'don-mclean-empty-chairs-acordes-ocultos',
  'empty-chairs': 'don-mclean-empty-chairs-acordes-ocultos',
  'emptychairs': 'don-mclean-empty-chairs-acordes-ocultos',
  'ruben-blades-amor-y-control-acordes-ocultos': 'ruben-blades-amor-y-control-acordes-ocultos',
  'ruben-blades-amor-y-control-acordes-ocultos-tiktok': 'ruben-blades-amor-y-control-acordes-ocultos',
  'la-cancion-que-la-orquesta-de-ruben-blades-no-podia-terminar-de-ensayar-sin-llorar': 'ruben-blades-amor-y-control-acordes-ocultos',
  'lacancionquelaorquestaderubenbladesnopodiaterminardeensayarsinllorar': 'ruben-blades-amor-y-control-acordes-ocultos',
  'ruben-blades-amor-y-control': 'ruben-blades-amor-y-control-acordes-ocultos',
  'amor-y-control': 'ruben-blades-amor-y-control-acordes-ocultos',
  'amorycontrol': 'ruben-blades-amor-y-control-acordes-ocultos',
  'los-prisioneros-tren-al-sur-acordes-ocultos': 'los-prisioneros-tren-al-sur-acordes-ocultos',
  'los-prisioneros-tren-al-sur-acordes-ocultos-tiktok': 'los-prisioneros-tren-al-sur-acordes-ocultos',
  'la-cancion-que-su-disquera-rechazo-y-se-convirtio-en-el-himno-de-las-familias-humildes': 'los-prisioneros-tren-al-sur-acordes-ocultos',
  'lacancionquesudisquerarechazoyseconvirtioenelhimnodelasfamiliashumildes': 'los-prisioneros-tren-al-sur-acordes-ocultos',
  'los-prisioneros-tren-al-sur': 'los-prisioneros-tren-al-sur-acordes-ocultos',
  'tren-al-sur': 'los-prisioneros-tren-al-sur-acordes-ocultos',
  'trenalsur': 'los-prisioneros-tren-al-sur-acordes-ocultos',
  'willie-nelson-city-of-new-orleans-acordes-ocultos': 'willie-nelson-city-of-new-orleans-acordes-ocultos',
  'willie-nelson-city-of-new-orleans-acordes-ocultos-tiktok': 'willie-nelson-city-of-new-orleans-acordes-ocultos',
  'el-joven-desahuciado-que-tuvo-lo-que-duraba-una-cerveza-para-salvar-a-su-familia': 'willie-nelson-city-of-new-orleans-acordes-ocultos',
  'eljovendesahuciadoquetuvoloquedurabaunacervezaparasalvarasufamilia': 'willie-nelson-city-of-new-orleans-acordes-ocultos',
  'willie-nelson-city-of-new-orleans': 'willie-nelson-city-of-new-orleans-acordes-ocultos',
  'city-of-new-orleans': 'willie-nelson-city-of-new-orleans-acordes-ocultos',
  'cityofneworleans': 'willie-nelson-city-of-new-orleans-acordes-ocultos',
  'ricardo-arjona-jesus-verbo-no-sustantivo-acordes-ocultos': 'ricardo-arjona-jesus-verbo-no-sustantivo-acordes-ocultos',
  'ricardo-arjona-jesus-verbo-no-sustantivo-acordes-ocultos-tiktok': 'ricardo-arjona-jesus-verbo-no-sustantivo-acordes-ocultos',
  'la-cancion-prohibida-de-un-maestro-rural-que-desafio-la-censura': 'ricardo-arjona-jesus-verbo-no-sustantivo-acordes-ocultos',
  'lacancionprohibidadeunmaestroruralquedesafiolacensura': 'ricardo-arjona-jesus-verbo-no-sustantivo-acordes-ocultos',
  'ricardo-arjona-jesus-verbo-no-sustantivo': 'ricardo-arjona-jesus-verbo-no-sustantivo-acordes-ocultos',
  'jesus-verbo-no-sustantivo': 'ricardo-arjona-jesus-verbo-no-sustantivo-acordes-ocultos',
  'jesusverbonosustantivo': 'ricardo-arjona-jesus-verbo-no-sustantivo-acordes-ocultos',
  'ricardo-arjona-senora-de-las-cuatro-decadas-acordes-ocultos': 'ricardo-arjona-senora-de-las-cuatro-decadas-acordes-ocultos',
  'ricardo-arjona-senora-de-las-cuatro-decadas-acordes-ocultos-tiktok': 'ricardo-arjona-senora-de-las-cuatro-decadas-acordes-ocultos',
  'ricardo-arjona-senora-de-las-cuatro-decadas': 'ricardo-arjona-senora-de-las-cuatro-decadas-acordes-ocultos',
  'senora-de-las-cuatro-decadas': 'ricardo-arjona-senora-de-las-cuatro-decadas-acordes-ocultos',
  'senoradelascuatrodecadas': 'ricardo-arjona-senora-de-las-cuatro-decadas-acordes-ocultos',
  'ricardo-arjona-ella-y-el-historia-en-los-acordes': 'ricardo-arjona-ella-y-el-historia-en-los-acordes',
  'ricardo-arjona-ella-y-el-historia-en-los-acordes-tiktok': 'ricardo-arjona-ella-y-el-historia-en-los-acordes',
  'la-cubana-y-el-neoyorquino-que-desafiaron-la-guerra-fria-por-amor': 'ricardo-arjona-ella-y-el-historia-en-los-acordes',
  'lacubanayelneoyorquinoquedesafiaronlaguerrafriaporamor': 'ricardo-arjona-ella-y-el-historia-en-los-acordes',
  'los-dos-amantes-que-se-cruzaron-en-el-mar-sin-volver-a-encontrarse': 'ricardo-arjona-ella-y-el-historia-en-los-acordes',
  'losdosamantesquesecruzaronenelmarsinvolveraencontrarse': 'ricardo-arjona-ella-y-el-historia-en-los-acordes',
  'el-romance-secreto-de-un-inmigrante-que-rompio-un-tabu-en-america-latina': 'ricardo-arjona-senora-de-las-cuatro-decadas-acordes-ocultos',
  'elromancesecretodeuninmigrantequerompiountabuenamericalatina': 'ricardo-arjona-senora-de-las-cuatro-decadas-acordes-ocultos',
  'ricardo-arjona-ella-y-el': 'ricardo-arjona-ella-y-el-historia-en-los-acordes',
  'ella-y-el': 'ricardo-arjona-ella-y-el-historia-en-los-acordes',
  'ellayel': 'ricardo-arjona-ella-y-el-historia-en-los-acordes',
  'ricardo-arjona-mi-novia-se-me-esta-poniendo-vieja-acordes-ocultos': 'ricardo-arjona-mi-novia-se-me-esta-poniendo-vieja-acordes-ocultos',
  'ricardo-arjona-mi-novia-se-me-esta-poniendo-vieja-acordes-ocultos-tiktok': 'ricardo-arjona-mi-novia-se-me-esta-poniendo-vieja-acordes-ocultos',
  'la-cancion-secreta-que-ricardo-arjona-casi-no-pudo-volver-a-cantar': 'ricardo-arjona-mi-novia-se-me-esta-poniendo-vieja-acordes-ocultos',
  'lacancionsecretaquericardoarjonacasinopudovolveracantar': 'ricardo-arjona-mi-novia-se-me-esta-poniendo-vieja-acordes-ocultos',
  'ricardo-arjona-mi-novia-se-me-esta-poniendo-vieja': 'ricardo-arjona-mi-novia-se-me-esta-poniendo-vieja-acordes-ocultos',
  'mi-novia-se-me-esta-poniendo-vieja': 'ricardo-arjona-mi-novia-se-me-esta-poniendo-vieja-acordes-ocultos',
  'minoviasemeestaponiendovieja': 'ricardo-arjona-mi-novia-se-me-esta-poniendo-vieja-acordes-ocultos',
  'bee-gees-to-love-somebody-acordes-ocultos': 'bee-gees-to-love-somebody-acordes-ocultos',
  'bee-gees-to-love-somebody-acordes-ocultos-tiktok': 'bee-gees-to-love-somebody-acordes-ocultos',
  'la-cancion-escrita-para-un-rey-que-murio-antes-de-cantarla': 'bee-gees-to-love-somebody-acordes-ocultos',
  'lacancionescritaparaunreyquemurioantesdecantarla': 'bee-gees-to-love-somebody-acordes-ocultos',
  'bee-gees-to-love-somebody': 'bee-gees-to-love-somebody-acordes-ocultos',
  'to-love-somebody': 'bee-gees-to-love-somebody-acordes-ocultos',
  'tolovesomebody': 'bee-gees-to-love-somebody-acordes-ocultos',
  'joan-osborne-one-of-us-acordes-ocultos': 'joan-osborne-one-of-us-acordes-ocultos',
  'la-balada-que-quisieron-censurar-con-bombas': 'joan-osborne-one-of-us-acordes-ocultos',
  'labaladaquequisieroncensurarconbombas': 'joan-osborne-one-of-us-acordes-ocultos',
  'joan-osborne-one-of-us': 'joan-osborne-one-of-us-acordes-ocultos',
  'one-of-us': 'joan-osborne-one-of-us-acordes-ocultos',
  'oneofus': 'joan-osborne-one-of-us-acordes-ocultos',
  'duncan-dhu-en-algun-lugar-historia-en-los-acordes': 'duncan-dhu-en-algun-lugar-historia-en-los-acordes',
  'la-tierra-del-olvido': 'duncan-dhu-en-algun-lugar-historia-en-los-acordes',
  'latierradelolvido': 'duncan-dhu-en-algun-lugar-historia-en-los-acordes',
  'duncan-dhu-en-algun-lugar': 'duncan-dhu-en-algun-lugar-historia-en-los-acordes',
  'en-algun-lugar': 'duncan-dhu-en-algun-lugar-historia-en-los-acordes',
  'enalgunlugar': 'duncan-dhu-en-algun-lugar-historia-en-los-acordes',
  'bob-dylan-blowin-in-the-wind-acordes-ocultos': 'bob-dylan-blowin-in-the-wind-acordes-ocultos',
  'la-balada-que-avergonzo-al-rey-del-soul': 'bob-dylan-blowin-in-the-wind-acordes-ocultos',
  'labaladaqueavergonzoalreydelsoul': 'bob-dylan-blowin-in-the-wind-acordes-ocultos',
  'bob-dylan-blowin-in-the-wind': 'bob-dylan-blowin-in-the-wind-acordes-ocultos',
  'blowin-in-the-wind': 'bob-dylan-blowin-in-the-wind-acordes-ocultos',
  'blowininthewind': 'bob-dylan-blowin-in-the-wind-acordes-ocultos',
  'silvio-rodriguez-oleo-de-mujer-con-sombrero-acordes-ocultos': 'silvio-rodriguez-oleo-de-mujer-con-sombrero-acordes-ocultos',
  'la-mujer-que-cobro-vida-en-un-carnaval-cubano': 'silvio-rodriguez-oleo-de-mujer-con-sombrero-acordes-ocultos',
  'lamujerquecobrovidaenuncarnavalcubano': 'silvio-rodriguez-oleo-de-mujer-con-sombrero-acordes-ocultos',
  'oleo-de-mujer-con-sombrero': 'silvio-rodriguez-oleo-de-mujer-con-sombrero-acordes-ocultos',
  'oleodemujerconsombrero': 'silvio-rodriguez-oleo-de-mujer-con-sombrero-acordes-ocultos',
  'silvio-rodriguez-oleo-de-mujer-con-sombrero': 'silvio-rodriguez-oleo-de-mujer-con-sombrero-acordes-ocultos',
  'victor-heredia-abel-pintos-bailando-con-tu-sombra-acordes-ocultos': 'victor-heredia-abel-pintos-bailando-con-tu-sombra-acordes-ocultos',
  'la-balada-de-amor-que-nacio-en-un-penal': 'victor-heredia-abel-pintos-bailando-con-tu-sombra-acordes-ocultos',
  'labaladadeamorquenacioenunpenal': 'victor-heredia-abel-pintos-bailando-con-tu-sombra-acordes-ocultos',
  'bailando-con-tu-sombra': 'victor-heredia-abel-pintos-bailando-con-tu-sombra-acordes-ocultos',
  'bailandocontusombra': 'victor-heredia-abel-pintos-bailando-con-tu-sombra-acordes-ocultos',
  'bailandocontusombraaleli': 'victor-heredia-abel-pintos-bailando-con-tu-sombra-acordes-ocultos',
  'victor-heredia-abel-pintos-bailando-con-tu-sombra': 'victor-heredia-abel-pintos-bailando-con-tu-sombra-acordes-ocultos',
  'barbra-streisand-neil-diamond-you-dont-bring-me-flowers-historia-en-los-acordes': 'barbra-streisand-neil-diamond-you-dont-bring-me-flowers-historia-en-los-acordes',
  'la-costumbre-de-apagar-la-luz-sin-mirarse': 'barbra-streisand-neil-diamond-you-dont-bring-me-flowers-historia-en-los-acordes',
  'lacostumbredeapagarlaluzsinmirarse': 'barbra-streisand-neil-diamond-you-dont-bring-me-flowers-historia-en-los-acordes',
  'you-dont-bring-me-flowers': 'barbra-streisand-neil-diamond-you-dont-bring-me-flowers-historia-en-los-acordes',
  'youdontbringmeflowers': 'barbra-streisand-neil-diamond-you-dont-bring-me-flowers-historia-en-los-acordes',
  'barbra-streisand-neil-diamond-you-dont-bring-me-flowers': 'barbra-streisand-neil-diamond-you-dont-bring-me-flowers-historia-en-los-acordes',
  'victor-manuel-solo-pienso-en-ti-acordes-ocultos': 'victor-manuel-solo-pienso-en-ti-acordes-ocultos',
  'el-amor-que-un-periodico-salvo-del-olvido': 'victor-manuel-solo-pienso-en-ti-acordes-ocultos',
  'elamorqueunperiodicosalvodelolvido': 'victor-manuel-solo-pienso-en-ti-acordes-ocultos',
  'victor-manuel-solo-pienso-en-ti': 'victor-manuel-solo-pienso-en-ti-acordes-ocultos',
  'victormanuelsolopiensoenti': 'victor-manuel-solo-pienso-en-ti-acordes-ocultos',
  'solo-pienso-en-ti': 'victor-manuel-solo-pienso-en-ti-acordes-ocultos',
  'solopiensoenti': 'victor-manuel-solo-pienso-en-ti-acordes-ocultos',
  'jose-luis-perales-y-como-es-el-acordes-ocultos': 'jose-luis-perales-y-como-es-el-acordes-ocultos',
  'la-balada-que-le-prohibieron-regalar-a-julio-iglesias': 'jose-luis-perales-y-como-es-el-acordes-ocultos',
  'labaladaqueleprohibieronregalarajulioiglesias': 'jose-luis-perales-y-como-es-el-acordes-ocultos',
  'jose-luis-perales-y-como-es-el': 'jose-luis-perales-y-como-es-el-acordes-ocultos',
  'y-como-es-el': 'jose-luis-perales-y-como-es-el-acordes-ocultos',
  'ycomoesel': 'jose-luis-perales-y-como-es-el-acordes-ocultos',
  'el-himno-de-perales-que-casi-canta-julio-iglesias': 'jose-luis-perales-y-como-es-el-acordes-ocultos',
  'elhimnodeperalesquecasiscantajulioiglesias': 'jose-luis-perales-y-como-es-el-acordes-ocultos',
  'gordon-lightfoot-if-you-could-read-my-mind-acordes-ocultos': 'gordon-lightfoot-if-you-could-read-my-mind-acordes-ocultos',
  'la-balada-que-su-propia-hija-le-obligo-a-corregir': 'gordon-lightfoot-if-you-could-read-my-mind-acordes-ocultos',
  'labaladaquesupropiahijaleobligoacorregir': 'gordon-lightfoot-if-you-could-read-my-mind-acordes-ocultos',
  'gordon-lightfoot-if-you-could-read-my-mind': 'gordon-lightfoot-if-you-could-read-my-mind-acordes-ocultos',
  'if-you-could-read-my-mind': 'gordon-lightfoot-if-you-could-read-my-mind-acordes-ocultos',
  'ifyoucouldreadmymind': 'gordon-lightfoot-if-you-could-read-my-mind-acordes-ocultos',
  'plain-white-ts-hey-there-delilah-acordes-ocultos': 'plain-white-ts-hey-there-delilah-acordes-ocultos',
  'la-cancion-de-amor-mas-famosa-que-nacio-de-una-mentira': 'plain-white-ts-hey-there-delilah-acordes-ocultos',
  'lacanciondeamormasfamosaquenaciodeunamentira': 'plain-white-ts-hey-there-delilah-acordes-ocultos',
  'plain-white-ts-hey-there-delilah': 'plain-white-ts-hey-there-delilah-acordes-ocultos',
  'hey-there-delilah': 'plain-white-ts-hey-there-delilah-acordes-ocultos',
  'heytheredelilah': 'plain-white-ts-hey-there-delilah-acordes-ocultos',
  'los-terricolas-luto-en-mi-alma-historia-en-los-acordes': 'los-terricolas-luto-en-mi-alma-historia-en-los-acordes',
  'la-tarde-que-el-amor-se-marcho-en-otros-brazos': 'los-terricolas-luto-en-mi-alma-historia-en-los-acordes',
  'latardequeelamorsemarchoenotrosbrazos': 'los-terricolas-luto-en-mi-alma-historia-en-los-acordes',
  'los-terricolas-luto-en-mi-alma': 'los-terricolas-luto-en-mi-alma-historia-en-los-acordes',
  'luto-en-mi-alma': 'los-terricolas-luto-en-mi-alma-historia-en-los-acordes',
  'lutoenmialma': 'los-terricolas-luto-en-mi-alma-historia-en-los-acordes',
  'elvis-presley-suspicious-minds-acordes-ocultos': 'elvis-presley-suspicious-minds-acordes-ocultos',
  'quisieron-frenarla-por-dinero-sin-saber-que-elvis-cantaba-a-las-cuatro-de-la-manana-el-adios-de-su-propio-matrimonio': 'elvis-presley-suspicious-minds-acordes-ocultos',
  'quisieronfrenarlapordinerosinsaberqueelviscantabaalascuatrodelamananaeladiosdesupropiomatrimonio': 'elvis-presley-suspicious-minds-acordes-ocultos',
  'elvis-presley-suspicious-minds': 'elvis-presley-suspicious-minds-acordes-ocultos',
  'suspicious-minds': 'elvis-presley-suspicious-minds-acordes-ocultos',
  'suspiciousminds': 'elvis-presley-suspicious-minds-acordes-ocultos',
  'jose-augusto-candilejas-acordes-ocultos': 'jose-augusto-candilejas-acordes-ocultos',
  'desterraron-a-su-autor-y-vetaron-su-melodia-veinte-anos-antes-de-desgarrarnos-en-espanol': 'jose-augusto-candilejas-acordes-ocultos',
  'desterraron-a-su-autor-en-alta-mar-y-tardo-veinte-anos-en-ganar-el-oscar-antes-de-desgarrar-nuestra-lengua': 'jose-augusto-candilejas-acordes-ocultos',
  'desterraronasuautorenaltamarytardoveinteanosenganareloscarantesdedesgarrarnuestralengua': 'jose-augusto-candilejas-acordes-ocultos',
  'jose-augusto-candilejas': 'jose-augusto-candilejas-acordes-ocultos',
  'candilejas': 'jose-augusto-candilejas-acordes-ocultos',
  'escribio-esta-cancion-a-los-23-anos-sin-entender-la-vida-y-tardo-medio-siglo-en-poder-cantarla-de-verdad': 'joni-mitchell-both-sides-now-acordes-ocultos',
  'escribioestacancionalos23anossinentenderlavidaytardomediosigloenpodercantarladeverdad': 'joni-mitchell-both-sides-now-acordes-ocultos',
  'both-sides-now': 'joni-mitchell-both-sides-now-acordes-ocultos',
  'el-ladron-de-pelo-largo-que-obligo-a-una-madre-a-mirarse-al-espejo': 'joan-manuel-serrat-senora-historia-en-los-acordes',
  'elladrondepelolargoqueobligoaunamadreamirarsealespejo': 'joan-manuel-serrat-senora-historia-en-los-acordes',
  'a-un-dia-luz-de-la-tierra-entendio-que-ninguna-frontera-vale-una-vida': 'la-oreja-de-van-gogh-europa-vii-historia-en-los-acordes',
  'aundialuzdelatierraentendioqueningunafronteravaleunavida': 'la-oreja-de-van-gogh-europa-vii-historia-en-los-acordes',
  'escribio-su-mayor-obra-maestra-justo-el-dia-en-que-la-banda-mas-grande-del-mundo-se-rompio': 'the-beatles-something-acordes-ocultos',
  'escribiosumayorobramaestrajustoeldiaenquelabandamasgrandedelmundoserompio': 'the-beatles-something-acordes-ocultos',
  'escribio-la-cancion-mas-hermosa-sobre-vivir-cuando-ya-habia-decidido-marcharse': 'violeta-parra-gracias-a-la-vida-acordes-ocultos',
  'escribiolacancionmashermosasobrevivircuandoyahabiadecididomarcharse': 'violeta-parra-gracias-a-la-vida-acordes-ocultos',
  'la-despedida-de-un-astronauta-que-la-television-no-se-atrevio-a-emitir': 'david-bowie-space-oddity-acordes-ocultos',
  'ladespedidadeunastronautaquelatelevisionnoseatrevioaemitir': 'david-bowie-space-oddity-acordes-ocultos',
  'el-amor-que-llegaba-sin-firma': 'cecilia-un-ramito-de-violetas-historia-en-los-acordes',
  'elamorquellegabasinfirma': 'cecilia-un-ramito-de-violetas-historia-en-los-acordes',
  'elsecretodelascensorlavenganzadesimongarfunkel': 'simon-and-garfunkel-the-boxer',
  'icantgetnosatisfaction': 'the-rolling-stones-satisfaction',
  'lacancionsinfin': 'limahl-never-ending-story',
  'lavozmasdulcelaluchamasamarga': 'the-carpenters-close-to-you',
  'lacancionquebonosalvodeldivorcio': 'u2-with-or-without-you',
  'laimprovisacionde30libras': 'pink-floyd-the-great-gig-in-the-sky',
  'laimprovisacionde30librasquecambiolahistoriadelrock': 'pink-floyd-the-great-gig-in-the-sky',
  'elhimnoprohibidoquehizotemblaraunregimen': 'pink-floyd-another-brick-in-the-wall-part-2',
  'gimmeshelter': 'the-rolling-stones-gimme-shelter',
  'elrescatedethesoundofsilence': 'simon-and-garfunkel-the-sound-of-silence',
  'elsabotajemusicalqueterminoenexitomundial': 'blur-song-2',
  'laconfesionmasoscuradelosanos80': 'phil-collins-in-the-air-tonight',
  'sanfrancisco': 'scott-mckenzie-san-francisco',
  'queenyelmilagrodelliveaid': 'queen-radio-ga-ga-live-aid-1985',
  'laverguenzaquecreounhimno': 'jose-maria-napoleon-vive',
  'elriffgrabadomientrasdormia': 'the-rolling-stones-satisfaction',
  'elhimnodiscoquenacioenelcautiverio': 'boney-m-rivers-of-babylon',
  'creep': 'radiohead-creep',
  'lacamisaqueguardoelultimoabrazo': 'the-irrepressibles-in-this-shirt',
  'elpactodesangredefleetwoodmac': 'fleetwood-mac-the-chain',
  'loveisblue': 'paul-mauriat-love-is-blue',
  'eldesafiodejesucristosuperstar': 'camilo-sesto-jesucristo-superstar-acordes-ocultos',
  'elarquitectodelsonidoeterno': 'gustavo-cerati-corazon-delator-catedrales-de-leyenda',
  'elmitoylasombrademarilyn': 'marilyn-monroe-candle-in-the-wind',
  'lareinaeternadelmariachi': 'rocio-durcal-amor-eterno-catedrales-de-leyenda',
  'elcometaindomable': 'janis-joplin-piece-of-my-heart-destellos-de-gloria',
  'delahumillacionalagloriaeterna': 'janis-joplin-piece-of-my-heart-destellos-de-gloria',
  'elprofetadescalzoquedesafioalamuerte': 'bob-marley-redemption-song-destellos-de-gloria',
  'lacanciondecunamastristedelmundo': 'minnie-riperton-lovin-you-acordes-ocultos',
  'elsecretodetimeinabottle': 'jim-croce-time-in-a-bottle-acordes-ocultos',
  'elmilagrodedoschicoshambrientos': 'jay-and-the-americans-this-magic-moment-acordes-ocultos',
  'elhombrequeaprendioacorrercontraelviento': 'bob-seger-against-the-wind',
  'lacancionnacidadelvientoencontra': 'bob-seger-against-the-wind',
  'lacancionnacidadelvientoencontratiktokcut': 'bob-seger-against-the-wind',
  'lamaquetaprohibida': 'celine-dion-my-heart-will-go-on',
  'elfusilocultoenlanieve': 'cat-stevens-father-and-son',
  'elhimnosolarnacidoenuncuartohelado': 'the-mamas-and-the-papas-california-dreamin-acordes-ocultos',
  'elllantoqueparalizoaunpais': 'isabel-pantoja-marinero-de-luces-acordes-ocultos',
  'elhimnoquejuraronnocantarjamas': 'acdc-its-a-long-way-to-the-top-acordes-ocultos',
  'elvalsnupcialquenacioenelpresidio': 'paloma-san-basilio-luna-de-miel-acordes-ocultos',
  'david-voy-a-colgar-la-llamada-telefonica-real-que-rompio-a-david-summers-y-creo-temblando-en-10-minutos': 'hombres-g-temblando-acordes-ocultos',
  'davidvoyacolgorlallamadatelefonicarealquerompioadavidsummersycreotemblandoen10minutos': 'hombres-g-temblando-acordes-ocultos',
  'temblando': 'hombres-g-temblando-acordes-ocultos',
  'hombres-g-temblando': 'hombres-g-temblando-acordes-ocultos',
  'voy-a-dormir-la-carta-que-alfonsina-echo-al-correo-antes-de-caminar-hacia-el-mar': 'mercedes-sosa-alfonsina-y-el-mar-acordes-ocultos',
  'voyadormirlacartaquealfonsinaechoalcorreoantesdecaminarhaciaelmar': 'mercedes-sosa-alfonsina-y-el-mar-acordes-ocultos',
  'alfonsina-y-el-mar': 'mercedes-sosa-alfonsina-y-el-mar-acordes-ocultos',
  'alfonsinayelmar': 'mercedes-sosa-alfonsina-y-el-mar-acordes-ocultos',
  'mercedes-sosa-alfonsina-y-el-mar': 'mercedes-sosa-alfonsina-y-el-mar-acordes-ocultos',
  'el-tema-machista-que-aretha-franklin-le-arrebato-a-otis-redding-para-salvar-su-propia-vida': 'aretha-franklin-respect-acordes-ocultos',
  'eltemamachistaquearethafranklinlearrebatoaotisreddingparasalvarsupropiavida': 'aretha-franklin-respect-acordes-ocultos',
  'aretha-franklin-respect': 'aretha-franklin-respect-acordes-ocultos',
  'arethafranklinrespect': 'aretha-franklin-respect-acordes-ocultos',
  'respect': 'aretha-franklin-respect-acordes-ocultos',
  'videokilledtheradiostar': 'buggles-video-killed-radio-star',
  'lacanciondeamormasterrorifica': 'everybreath',
  'lacanciondeamormasincomodadelosanos60': 'younggirl',
  'elhimnoquequeenrechazo': 'tiger',
  'elbocadilloqueinventoelfuzz': 'fuzz',
  'illbethereforyou': 'illbethere',
  'lamusicaquedirigioaunamusa': 'west',
  'elacordequesalvoaunclasico': 'tinman',
  'elsoulqueenamoroalacorona': 'the-three-degrees-when-will-i-see-you-again',
  'elhimnodeluzquenaciodeunabilleteraperdida': 'the-5th-dimension-aquarius-acordes-ocultos',
  'elhitqueodiabasupropiabanda': 'africa',
  'mininaveneno': 'veneno',
  'elhimnodepazqueconmovioenlaguerra': 'bette-midler-from-a-distance',
  'dreamweaver': 'dream',
  'elsecretodeadioschicodemibarrio': 'tormenta-adios-chico-de-mi-barrio-acordes-ocultos',
  'elhimnodelamorquetuvoquecruzareloceano': 'manolo-galvan-te-quise-te-quiero-y-te-querre-acordes-ocultos',
  'lavozquevencioalmiedo': 'mercedes-sosa-todo-cambia-catedrales-de-leyenda',
  'lallamadaquehizolloraraamerica': 'king-clave-mi-corazon-lloro-acordes-ocultos',
  'lacanciondelabandonomasinexplicabledelpop': 'kiki-dee-amoureuse-acordes-ocultos',
  'lavozincombustiblequedesafioaltiempo': 'raphael-ave-maria-catedrales-de-leyenda',
  'lavozdetrasdeunabandaquenoexistia': 'the-archies-sugar-sugar-acordes-ocultos',
  'lacancionmasdulcenacidadeunavenganza': 'the-archies-sugar-sugar-acordes-ocultos',
  'elhimnoquenaciodeunadespedida': 'the-hollies-he-aint-heavy-hes-my-brother-acordes-ocultos',
  'ninobravolavozeternaquedetuvoelasfalto': 'nino-bravo-un-beso-y-una-flor-destellos-de-gloria',
  'elcometaqueardioensupropiofuego': 'amy-winehouse-back-to-black-destellos-de-gloria',
  'lacancionprohibidaquedesafiolamoralde1975': 'manolo-galvan-hoy-no-me-levanto-acordes-ocultos',
  'elsecretotraslasgafasoscuras': 'fr-david-words-acordes-ocultos',
  'laconfesionquevencioalsilencio': 'fr-david-words-acordes-ocultos',
  'elnombrequesalvounavidacuarentaanosdespues': 'the-poppy-family-which-way-you-goin-billy-acordes-ocultos',
  'elhijoquenadieesperaba': 'miguel-angel-robles-viuda-a-los-20-anos-historia-en-los-acordes',
  'elenigmadelgatoazul': 'roberto-carlos-un-gato-en-la-oscuridad-acordes-ocultos',
  'laquiebraqueparioaqueen': 'queen-bohemian-rhapsody-forjados-en-el-barro',
  'elgigantequecantodesdelassombras': 'nelson-ned-dejame-si-estoy-llorando',
  'elcolosodeunmetro': 'nelson-ned-dejame-si-estoy-llorando',
  'elcolosodeunmetroqueconquistoelmundo': 'nelson-ned-dejame-si-estoy-llorando',
  'nelsonneddejamesiestoyllorando': 'nelson-ned-dejame-si-estoy-llorando',
  'lacanciondeamorquecreyeronunamaldicion': 'silvio-rodriguez-ojala-acordes-ocultos',
  'elexorcismoqueconfundieronconunamaldicion': 'silvio-rodriguez-ojala-acordes-ocultos',
  'silviorodriguezojalaacordesocultos': 'silvio-rodriguez-ojala-acordes-ocultos',
  'lacanterainagotable': 'silvio-rodriguez-catedrales-de-leyenda',
  'silviorodriguezcatedralesdeleyenda': 'silvio-rodriguez-catedrales-de-leyenda',
  'elcantoquetrascendiolaseras': 'silvio-rodriguez-catedrales-de-leyenda',
  'elanimaldegalaxiaquepudieronquebrar': 'silvio-rodriguez-el-elegido-acordes-ocultos',
  'elanimaldegalaxia': 'silvio-rodriguez-el-elegido-acordes-ocultos',
  'canciondelelegido': 'silvio-rodriguez-el-elegido-acordes-ocultos',
  'silviorodriguezelelegidoacordesocultos': 'silvio-rodriguez-el-elegido-acordes-ocultos',
  'elmantradesobriedadquesalvoalashijasdelrock': 'wilson-phillips-hold-on-acordes-ocultos',
  'elmantradesobriedad': 'wilson-phillips-hold-on-acordes-ocultos',
  'wilsonphillipsholdonacordesocultos': 'wilson-phillips-hold-on-acordes-ocultos',
  'wilsonphillipsholdon': 'wilson-phillips-hold-on-acordes-ocultos',
  'elriffqueconquistoelmundoydestruyounaamistad': 'europe-the-final-countdown-acordes-ocultos',
  'elriffqueconquistoelmundo': 'europe-the-final-countdown-acordes-ocultos',
  'thefinalcountdown': 'europe-the-final-countdown-acordes-ocultos',
  'europethefinalcountdownacordesocultos': 'europe-the-final-countdown-acordes-ocultos',
  'elpoemadeunninode14anosqueseconvirtioenleyenda': 'heroes-del-silencio-maldito-duende-acordes-ocultos',
  'elpoemadeunninode14anos': 'heroes-del-silencio-maldito-duende-acordes-ocultos',
  'malditoduende': 'heroes-del-silencio-maldito-duende-acordes-ocultos',
  'heroesdelsilenciomalditoduendeacordesocultos': 'heroes-del-silencio-maldito-duende-acordes-ocultos',
  'heroesdelsilenciomalditoduende': 'heroes-del-silencio-maldito-duende-acordes-ocultos',
  'lostreshijosdeobrerosquedesafiaronaundictadorconguitarrasdejuguete': 'los-prisioneros-el-baile-de-los-que-sobran-forjados-en-el-barro',
  'lostreshijosdeobrerosquedesafiaronaundictador': 'los-prisioneros-el-baile-de-los-que-sobran-forjados-en-el-barro',
  'elbailedelosquesobran': 'los-prisioneros-el-baile-de-los-que-sobran-forjados-en-el-barro',
  'losprisioneroselbailedelosquesobran': 'los-prisioneros-el-baile-de-los-que-sobran-forjados-en-el-barro',
  'losprisioneroselbailedelosquesobranforjadosenelbarro': 'los-prisioneros-el-baile-de-los-que-sobran-forjados-en-el-barro',
  'eldiscodeorodondesuscropiosmusicos': 'the-grass-roots-midnight-confessions-acordes-ocultos',
  'eldiscodeorodondesuscropiostocartenianprohibido': 'the-grass-roots-midnight-confessions-acordes-ocultos',
  'eldiscodeoro': 'the-grass-roots-midnight-confessions-acordes-ocultos',
  'midnightconfessions': 'the-grass-roots-midnight-confessions-acordes-ocultos',
  'thegrassrootsmidnightconfessions': 'the-grass-roots-midnight-confessions-acordes-ocultos',
  'thegrassrootsmidnightconfessionsacordesocultos': 'the-grass-roots-midnight-confessions-acordes-ocultos',
  'patrickamormio': 'isabel-paton-patrick-amor-mio-acordes-ocultos',
  'elorganoaccidental': 'bob-dylan-like-a-rolling-stone-acordes-ocultos',
  'thatsallright': 'elvis-presley-thats-all-right-acordes-ocultos',
  'zombie': 'the-cranberries-zombie-acordes-ocultos',
  'elsolodesaxodebakerstreet': 'gerry-rafferty-baker-street-acordes-ocultos',
  'elfracasoolvidadoqueconquistoelmundo': 'jeanette-porque-te-vas-acordes-ocultos',
  'jeanetteporquetevas': 'jeanette-porque-te-vas-acordes-ocultos',
  'jeanetteporquetevasacordesocultos': 'jeanette-porque-te-vas-acordes-ocultos',
  'lasuplicaqueparoungolpe': 'the-supremes-stop-in-the-name-of-love',
  'stopinthenameoflove': 'the-supremes-stop-in-the-name-of-love',
  'thesupremesstopinthenameoflove': 'the-supremes-stop-in-the-name-of-love',
  'lamujerqueesperotodasuvidaenelanden': 'joan-manuel-serrat-penelope-historia-en-los-acordes',
  'penelopeserrat': 'joan-manuel-serrat-penelope-historia-en-los-acordes',
  'joanmanuelserratpenelope': 'joan-manuel-serrat-penelope-historia-en-los-acordes',
  'joanmanuelserratpenelopehistoriaenlosacordes': 'joan-manuel-serrat-penelope-historia-en-los-acordes',
  'ladespedidamasbelladelamusica': 'jarabe-de-palo-eso-que-tu-me-das-acordes-ocultos',
  'eltestamentodeamormaspurodelamusica': 'jarabe-de-palo-eso-que-tu-me-das-acordes-ocultos',
  'esoquetumedas': 'jarabe-de-palo-eso-que-tu-me-das-acordes-ocultos',
  'paudonesesoquetumedas': 'jarabe-de-palo-eso-que-tu-me-das-acordes-ocultos',
  'jarabedepaloesoquetumedas': 'jarabe-de-palo-eso-que-tu-me-das-acordes-ocultos',
  'jarabedepaloesoquetumedasacordesocultos': 'jarabe-de-palo-eso-que-tu-me-das-acordes-ocultos',
  'elpactoquedisolvioalgigantedelrock': 'led-zeppelin-kashmir-acordes-ocultos',
  'ledzeppelinkashmir': 'led-zeppelin-kashmir-acordes-ocultos',
  'ledzeppelinkashmiracordesocultos': 'led-zeppelin-kashmir-acordes-ocultos',
  'elreylagartoyelfuegoeterno': 'the-doors-touch-me',
  'thedoorstouchme': 'the-doors-touch-me',
  'jimmorrisonhomenajedestellosdegloria': 'the-doors-touch-me',
  'lamuertedebonzo': 'led-zeppelin-kashmir-acordes-ocultos',
  'elpactodehonor': 'led-zeppelin-kashmir-acordes-ocultos',
  'elmitodelninoahogado': 'jose-luis-perales-un-velero-llamado-libertad-acordes-ocultos',
  'unvelerollamadolibertad': 'jose-luis-perales-un-velero-llamado-libertad-acordes-ocultos',
  'joseluisperalesunvelerollamadolibertad': 'jose-luis-perales-un-velero-llamado-libertad-acordes-ocultos',
  'joseluisperalesunvelerollamadolibertadacordesocultos': 'jose-luis-perales-un-velero-llamado-libertad-acordes-ocultos',
  'elmitodelninoahogadoyeldolorrealdejoseluisperales': 'jose-luis-perales-un-velero-llamado-libertad-acordes-ocultos',
  'pequenomarinero': 'jose-luis-perales-un-velero-llamado-libertad-acordes-ocultos',
  'tearsinheaven': 'eric-clapton-tears-in-heaven-acordes-ocultos',
  'ericclaptontearsinheaven': 'eric-clapton-tears-in-heaven-acordes-ocultos',
  'ericclaptontearsinheavenacordesocultos': 'eric-clapton-tears-in-heaven-acordes-ocultos',
  'eldueloqueconmovioalmundo': 'eric-clapton-tears-in-heaven-acordes-ocultos',
  'elacordequesalvoaunpadre': 'eric-clapton-tears-in-heaven-acordes-ocultos',
  'pieromiviejo': 'piero-mi-viejo-catedrales-de-leyenda',
  'pieromiviejocatedralesdeleyenda': 'piero-mi-viejo-catedrales-de-leyenda',
  'miviejo': 'piero-mi-viejo-catedrales-de-leyenda',
  'lavozeternaquelecantoanuestrospadres': 'piero-mi-viejo-catedrales-de-leyenda',
  'rociojurado': 'rocio-jurado-como-una-ola-catedrales-de-leyenda',
  'rociojuradocatedralesdeleyenda': 'rocio-jurado-como-una-ola-catedrales-de-leyenda',
  'comounaola': 'rocio-jurado-como-una-ola-catedrales-de-leyenda',
  'rociojuradocomounaola': 'rocio-jurado-como-una-ola-catedrales-de-leyenda',
  'lamasgrande': 'rocio-jurado-como-una-ola-catedrales-de-leyenda',
  'yesterdayoncemore': 'the-carpenters-yesterday-once-more-acordes-ocultos',
  'thecarpentersyesterdayoncemore': 'the-carpenters-yesterday-once-more-acordes-ocultos',
  'thecarpentersyesterdayoncemoreacordesocultos': 'the-carpenters-yesterday-once-more-acordes-ocultos',
  'elrefugioquellegodemasiadotarde': 'the-carpenters-yesterday-once-more-acordes-ocultos',
  'eldolorocultotraslanostalgia': 'the-carpenters-yesterday-once-more-acordes-ocultos',
  'beegees': 'bee-gees-how-can-you-mend-a-broken-heart-acordes-ocultos',
  'howcanyoumendabrokenheart': 'bee-gees-how-can-you-mend-a-broken-heart-acordes-ocultos',
  'beegeeshowcanyoumendabrokenheart': 'bee-gees-how-can-you-mend-a-broken-heart-acordes-ocultos',
  'elpactodesangredelosbeegees': 'bee-gees-how-can-you-mend-a-broken-heart-acordes-ocultos',
  'comopuedesremendaruncorazonroto': 'bee-gees-how-can-you-mend-a-broken-heart-acordes-ocultos',
  'elcolosodeunmetroqueconquistoelmundo': 'nelson-ned-dejame-si-estoy-llorando',
  'elcolosodeunmetro': 'nelson-ned-dejame-si-estoy-llorando',
  'dejamesiestoyllorando': 'nelson-ned-dejame-si-estoy-llorando',
  'nelsonneddejamesiestoyllorando': 'nelson-ned-dejame-si-estoy-llorando',
  'blacksabbath': 'black-sabbath-paranoid-forjados-en-el-barro',
  'paranoid': 'black-sabbath-paranoid-forjados-en-el-barro',
  'blacksabbathparanoid': 'black-sabbath-paranoid-forjados-en-el-barro',
  'elaceroquesangroenlaniebla': 'black-sabbath-paranoid-forjados-en-el-barro',
  'descalzasenelparaiso': 'the-supremes-love-child-acordes-ocultos',
  'lovechild': 'the-supremes-love-child-acordes-ocultos',
  'thesupremeslovechild': 'the-supremes-love-child-acordes-ocultos',
  'dianarosslovechild': 'the-supremes-love-child-acordes-ocultos',
  'thesupremeslovechildacordesocultos': 'the-supremes-love-child-acordes-ocultos',
  'lanoviaeternadeunpais': 'angelica-maria-a-donde-va-nuestro-amor-catedrales-de-leyenda',
  'angelicamaria': 'angelica-maria-a-donde-va-nuestro-amor-catedrales-de-leyenda',
  'adondevanuestroamor': 'angelica-maria-a-donde-va-nuestro-amor-catedrales-de-leyenda',
  'angelicamariaadondevanuestroamor': 'angelica-maria-a-donde-va-nuestro-amor-catedrales-de-leyenda',
  'lanoviademexico': 'angelica-maria-a-donde-va-nuestro-amor-catedrales-de-leyenda',
  'muchachaitalianavieneacasarse': 'angelica-maria-a-donde-va-nuestro-amor-catedrales-de-leyenda',
  'lamascaradediosenelcuadrilatero': 'mister-loco-religious-man-acordes-ocultos',
  'misterloco': 'mister-loco-religious-man-acordes-ocultos',
  'religiousman': 'mister-loco-religious-man-acordes-ocultos',
  'misterlocoreligiousman': 'mister-loco-religious-man-acordes-ocultos',
  'misterlocoreligiousmanacordesocultos': 'mister-loco-religious-man-acordes-ocultos',
  'fraytormenta': 'mister-loco-religious-man-acordes-ocultos',
  'ritchievalensylamoneda': 'ritchie-valens-la-bamba-destellos-de-gloria',
  'ritchievalens': 'ritchie-valens-la-bamba-destellos-de-gloria',
  'labamba': 'ritchie-valens-la-bamba-destellos-de-gloria',
  'eldiaquemuriolamusica': 'ritchie-valens-la-bamba-destellos-de-gloria',
  'elfindelmundodeskeeterdavis': 'skeeter-davis-the-end-of-the-world',
  'skeeterdavis': 'skeeter-davis-the-end-of-the-world',
  'theendoftheworld': 'skeeter-davis-the-end-of-the-world',
  'skeeterdavistheendoftheworld': 'skeeter-davis-the-end-of-the-world',
  'dondeelmarguardounamor': 'emilio-jose-nuestra-playa-historia-en-los-acordes',
  'emiliojose': 'emilio-jose-nuestra-playa-historia-en-los-acordes',
  'nuestraplaya': 'emilio-jose-nuestra-playa-historia-en-los-acordes',
  'emiliojosenuestraplaya': 'emilio-jose-nuestra-playa-historia-en-los-acordes',
  'emiliojosenuestraplayahistoriaenlosacordes': 'emilio-jose-nuestra-playa-historia-en-los-acordes',
  'dancingqueen': 'abba-dancing-queen',
  'abba': 'abba-dancing-queen',
  'abbadancingqueen': 'abba-dancing-queen',
  'elacordemasfamosodelahistoria': 'the-beatles-a-day-in-the-life',
  'adayinthelife': 'the-beatles-a-day-in-the-life',
  'thebeatlesadayinthelife': 'the-beatles-a-day-in-the-life',
  'beatlesadayinthelife': 'the-beatles-a-day-in-the-life',
  'lavozfantasmadeltrajeblanco': 'the-rubettes-sugar-baby-love-acordes-ocultos',
  'therubettes': 'the-rubettes-sugar-baby-love-acordes-ocultos',
  'sugarbabylove': 'the-rubettes-sugar-baby-love-acordes-ocultos',
  'laultimavisitadeldiamanteloco': 'pink-floyd-shine-on-you-crazy-diamond',
  'shineonyoucrazydiamond': 'pink-floyd-shine-on-you-crazy-diamond',
  'pinkfloydshineonyoucrazydiamond': 'pink-floyd-shine-on-you-crazy-diamond',
  'eldiamantequevolviodelfrio': 'pink-floyd-shine-on-you-crazy-diamond',
  'sydbarrett': 'pink-floyd-shine-on-you-crazy-diamond',
  'pauldavinci': 'the-rubettes-sugar-baby-love-acordes-ocultos',
  'therubettessugarbabylove': 'the-rubettes-sugar-baby-love-acordes-ocultos',
  'therubettessugarbabyloveacordesocultos': 'the-rubettes-sugar-baby-love-acordes-ocultos',
  'elviajetridimensional': 'led-zeppelin-whole-lotta-love',
  'wholelottalove': 'led-zeppelin-whole-lotta-love',
  'ledzeppelinwholelottalove': 'led-zeppelin-whole-lotta-love',
  'tinydancer': 'elton-john-tiny-dancer',
  'eltonjohntinydancer': 'elton-john-tiny-dancer',
  'lacostureradelabanda': 'elton-john-tiny-dancer',
  'browneyedgirl': 'van-morrison-brown-eyed-girl',
  'vanmorrisonbrowneyedgirl': 'van-morrison-brown-eyed-girl',
  'elhombrequefingioserotro': 'the-rubettes-baby-i-know-historia-en-los-acordes',
  'babyiknow': 'the-rubettes-baby-i-know-historia-en-los-acordes',
  'therubettesbabyiknow': 'the-rubettes-baby-i-know-historia-en-los-acordes',
  'therubettesbabyiknowhistoriaenlosacordes': 'the-rubettes-baby-i-know-historia-en-los-acordes',
  'laprofeciadeunadespedida': 'sergio-denis-te-llamo-para-despedirme-acordes-ocultos',
  'sergiodenis': 'sergio-denis-te-llamo-para-despedirme-acordes-ocultos',
  'tellamoparadespedirme': 'sergio-denis-te-llamo-para-despedirme-acordes-ocultos',
  'sergiodenistellamoparadespedirme': 'sergio-denis-te-llamo-para-despedirme-acordes-ocultos',
  'sergiodenistellamoparadespedirmeacordesocultos': 'sergio-denis-te-llamo-para-despedirme-acordes-ocultos',
  'elhimnoalegredeunmoribundo': 'terry-jacks-seasons-in-the-sun-acordes-ocultos',
  'terryjacks': 'terry-jacks-seasons-in-the-sun-acordes-ocultos',
  'seasonsinthesun': 'terry-jacks-seasons-in-the-sun-acordes-ocultos',
  'terryjacksseasonsinthesun': 'terry-jacks-seasons-in-the-sun-acordes-ocultos',
  'terryjacksseasonsinthesunacordesocultos': 'terry-jacks-seasons-in-the-sun-acordes-ocultos',
  'elpactorotodeunacuna': 'pablo-milanes-yolanda-acordes-ocultos',
  'pablomilanes': 'pablo-milanes-yolanda-acordes-ocultos',
  'yolanda': 'pablo-milanes-yolanda-acordes-ocultos',
  'pablomilanesyolanda': 'pablo-milanes-yolanda-acordes-ocultos',
  'pablomilanesyolandaacordesocultos': 'pablo-milanes-yolanda-acordes-ocultos',
  'elecodelninoquenoqueriaserdios': 'kurt-cobain-the-man-who-sold-the-world-destellos-de-gloria',
  'kurtcobain': 'kurt-cobain-the-man-who-sold-the-world-destellos-de-gloria',
  'themanwhosoldtheworld': 'kurt-cobain-the-man-who-sold-the-world-destellos-de-gloria',
  'kurtcobainthemanwhosoldtheworld': 'kurt-cobain-the-man-who-sold-the-world-destellos-de-gloria',
  'kurtcobainthemanwhosoldtheworlddestellosdegloria': 'kurt-cobain-the-man-who-sold-the-world-destellos-de-gloria',
  'laapuestasuicidadelainvasionmarciana': 'jeff-wayne-the-war-of-the-worlds-acordes-ocultos',
  'jeffwayne': 'jeff-wayne-the-war-of-the-worlds-acordes-ocultos',
  'thewaroftheworlds': 'jeff-wayne-the-war-of-the-worlds-acordes-ocultos',
  'theeveofthewar': 'jeff-wayne-the-war-of-the-worlds-acordes-ocultos',
  'jeffwaynethewaroftheworlds': 'jeff-wayne-the-war-of-the-worlds-acordes-ocultos',
  'jeffwaynethewaroftheworldsacordesocultos': 'jeff-wayne-the-war-of-the-worlds-acordes-ocultos',
  'elgigantedeaceroquedesafioalasestrellas': 'jeff-wayne-thunder-child-historia-en-los-acordes',
  'thunderchild': 'jeff-wayne-thunder-child-historia-en-los-acordes',
  'jeffwaynethunderchild': 'jeff-wayne-thunder-child-historia-en-los-acordes',
  'jeffwaynethunderchildhistoriaenlosacordes': 'jeff-wayne-thunder-child-historia-en-los-acordes',
  'elhimnoqueaprendioalevantarnosdelosescombros': 'soda-stereo-cuando-pase-el-temblor',
  'el-himno-que-aprendio-a-levantarnos-de-los-escombros': 'soda-stereo-cuando-pase-el-temblor',
  'cuandopaseeltemblor': 'soda-stereo-cuando-pase-el-temblor',
  'sodastereocuandopaseeltemblor': 'soda-stereo-cuando-pase-el-temblor',
  'ladisculpaquetardo80anosellegrar': 'don-mclean-vincent-acordes-ocultos',
  'ladisculpaquetardo80anosenllegar': 'don-mclean-vincent-acordes-ocultos',
  'la-disculpa-que-tardo-80-anos-en-llegar': 'don-mclean-vincent-acordes-ocultos',
  'vincent': 'don-mclean-vincent-acordes-ocultos',
  'starrystarrynight': 'don-mclean-vincent-acordes-ocultos',
  'donmcleanvincent': 'don-mclean-vincent-acordes-ocultos',
  'donmcleanvincentacordesocultos': 'don-mclean-vincent-acordes-ocultos',
  'elmilagroacusticoenlaclinicasuiza': 'the-rolling-stones-angie-acordes-ocultos',
  'el-milagro-acustico-en-la-clinica-suiza': 'the-rolling-stones-angie-acordes-ocultos',
  'angie': 'the-rolling-stones-angie-acordes-ocultos',
  'therollingstonesangie': 'the-rolling-stones-angie-acordes-ocultos',
  'therollingstonesangieacordesocultos': 'the-rolling-stones-angie-acordes-ocultos',
  'rollingstonesangie': 'the-rolling-stones-angie-acordes-ocultos',
  'anagabriel': 'ana-gabriel-mi-talisman-catedrales-de-leyenda',
  'mitalisman': 'ana-gabriel-mi-talisman-catedrales-de-leyenda',
  'anagabrielmitalisman': 'ana-gabriel-mi-talisman-catedrales-de-leyenda',
  'anagabrielmitalismancatedralesdeleyenda': 'ana-gabriel-mi-talisman-catedrales-de-leyenda',
  'mi-talisman': 'ana-gabriel-mi-talisman-catedrales-de-leyenda',
  'lapreguntaquehizotemblarauncorazon': 'jose-luis-perales-dime-historia-en-los-acordes',
  'la-pregunta-que-hizo-temblar-a-un-corazon': 'jose-luis-perales-dime-historia-en-los-acordes',
  'dime': 'jose-luis-perales-dime-historia-en-los-acordes',
  'joseluisperalesdime': 'jose-luis-perales-dime-historia-en-los-acordes',
  'joseluisperalesdimehistoriaenlosacordes': 'jose-luis-perales-dime-historia-en-los-acordes',
  'elexitoquedestruyoalabanda': 'berlin-take-my-breath-away-acordes-ocultos',
  'el-exito-que-destruyo-a-la-banda': 'berlin-take-my-breath-away-acordes-ocultos',
  'takemybreathaway': 'berlin-take-my-breath-away-acordes-ocultos',
  'berlintakemybreathaway': 'berlin-take-my-breath-away-acordes-ocultos',
  'berlin-take-my-breath-away': 'berlin-take-my-breath-away-acordes-ocultos',
  'laverdaderahistoriatrasenelmuelledesanblas': 'mana-en-el-muelle-de-san-blas-acordes-ocultos',
  'la-verdadera-historia-tras-en-el-muelle-de-san-blas': 'mana-en-el-muelle-de-san-blas-acordes-ocultos',
  'enelmuelledesanblas': 'mana-en-el-muelle-de-san-blas-acordes-ocultos',
  'en-el-muelle-de-san-blas': 'mana-en-el-muelle-de-san-blas-acordes-ocultos',
  'manaenelmuelledesanblas': 'mana-en-el-muelle-de-san-blas-acordes-ocultos',
  'manaenelmuelledesanblasacordesocultos': 'mana-en-el-muelle-de-san-blas-acordes-ocultos',
  'elpactodelascenizas': 'bee-gees-how-can-you-mend-a-broken-heart-acordes-ocultos',
  'song2': 'blur-song-2',
  'blursong2': 'blur-song-2',
  'elsabotajedelosdosminutos': 'blur-song-2',
  'riversofbabylon': 'boney-m-rivers-of-babylon',
  'boneymriversofbabylon': 'boney-m-rivers-of-babylon',
  'ellamentodelosesclavos': 'boney-m-rivers-of-babylon',
  'eljardininfinitodelnuevosol': 'nino-bravo-america-america-historia-en-los-acordes',
  'el-jardin-infinito-del-nuevo-sol': 'nino-bravo-america-america-historia-en-los-acordes',
  'ninobravoamericaamerica': 'nino-bravo-america-america-historia-en-los-acordes',
  'ninobravoamericaamericahistoriaenlosacordes': 'nino-bravo-america-america-historia-en-los-acordes',
  'americaamerica': 'nino-bravo-america-america-historia-en-los-acordes',
  'lacancioninacabadaquehizolloraraglencampbell': 'glen-campbell-wichita-lineman-acordes-ocultos',
  'la-cancion-inacabada-que-hizo-llorar-a-glen-campbell': 'glen-campbell-wichita-lineman-acordes-ocultos',
  'wichitalineman': 'glen-campbell-wichita-lineman-acordes-ocultos',
  'glencampbellwichitalineman': 'glen-campbell-wichita-lineman-acordes-ocultos',
  'glencampbellwichitalinemanacordesocultos': 'glen-campbell-wichita-lineman-acordes-ocultos',
  'lascuatropalabrasdeunpadrequeinmortalizaronajourney': 'journey-dont-stop-believin-acordes-ocultos',
  'las-cuatro-palabras-de-un-padre-que-inmortalizaron-a-journey': 'journey-dont-stop-believin-acordes-ocultos',
  'dontstopbelievin': 'journey-dont-stop-believin-acordes-ocultos',
  'dontstopbelieving': 'journey-dont-stop-believin-acordes-ocultos',
  'journeydontstopbelievin': 'journey-dont-stop-believin-acordes-ocultos',
  'journeydontstopbelievinacordesocultos': 'journey-dont-stop-believin-acordes-ocultos',
  'elsecretoagridulceocultodetrasdelasonrisadedaydreambeliever': 'the-monkees-daydream-believer-acordes-ocultos',
  'el-secreto-agridulce-oculto-detras-de-la-sonrisa-de-daydream-believer': 'the-monkees-daydream-believer-acordes-ocultos',
  'daydreambeliever': 'the-monkees-daydream-believer-acordes-ocultos',
  'themonkeesdaydreambeliever': 'the-monkees-daydream-believer-acordes-ocultos',
  'themonkeesdaydreambelieveracordesocultos': 'the-monkees-daydream-believer-acordes-ocultos',
  'bemybabyelhimnodeamoradolescentequecostolalibertadasupropiavoz': 'the-ronettes-be-my-baby-acordes-ocultos',
  'bemybabyelhimnodeamoradolescentequelecostolalibertadasupropiavoz': 'the-ronettes-be-my-baby-acordes-ocultos',
  'be-my-baby-el-himno-de-amor-adolescente-que-le-costo-la-libertad-a-su-propia-voz': 'the-ronettes-be-my-baby-acordes-ocultos',
  'bemybaby': 'the-ronettes-be-my-baby-acordes-ocultos',
  'theronettesbemybaby': 'the-ronettes-be-my-baby-acordes-ocultos',
  'theronettesbemybabyacordesocultos': 'the-ronettes-be-my-baby-acordes-ocultos',
  'elsecretodetrasdecrimsonandcloverdospalabrasaldespertarlamafiayunacintarobada': 'tommy-james-crimson-and-clover-acordes-ocultos',
  'el-secreto-detras-de-crimson-and-clover-dos-palabras-al-despertar-la-mafia-y-una-cinta-robada': 'tommy-james-crimson-and-clover-acordes-ocultos',
  'crimsonandclover': 'tommy-james-crimson-and-clover-acordes-ocultos',
  'tommyjamescrimsonandclover': 'tommy-james-crimson-and-clover-acordes-ocultos',
  'tommyjamescrimsonandcloveracordesocultos': 'tommy-james-crimson-and-clover-acordes-ocultos',
  'manuelalejandrolafracturaalos16anosquefrustroalconcertistaydiovidaalgranautordelabaladaenespanol': 'manuel-alejandro-catedrales-de-leyenda',
  'manuel-alejandro-la-fractura-a-los-16-anos-que-frustro-al-concertista-y-dio-vida-al-gran-autor-de-la-balada-en-espanol': 'manuel-alejandro-catedrales-de-leyenda',
  'manuelalejandro': 'manuel-alejandro-catedrales-de-leyenda',
  'manuelalejandrocatedralesdeleyenda': 'manuel-alejandro-catedrales-de-leyenda',
  'deperderasumadrealos5anosaprovocarelmayorboicotmundialdelosanos80': 'madonna-like-a-prayer-acordes-ocultos',
  'de-perder-a-su-madre-a-los-5-anos-a-provocar-el-mayor-boicot-mundial-de-los-anos-80': 'madonna-like-a-prayer-acordes-ocultos',
  'likeaprayer': 'madonna-like-a-prayer-acordes-ocultos',
  'madonnalikeaprayer': 'madonna-like-a-prayer-acordes-ocultos',
  'madonnalikeaprayeracordesocultos': 'madonna-like-a-prayer-acordes-ocultos',
  'lallamadaabrasilqueinspiroelhimnodelasmadresenunabolsadepan': 'denisse-de-kalafe-senora-senora-acordes-ocultos',
  'la-llamada-a-brasil-que-inspiro-el-himno-de-las-madres-en-una-bolsa-de-pan': 'denisse-de-kalafe-senora-senora-acordes-ocultos',
  'senorasenora': 'denisse-de-kalafe-senora-senora-acordes-ocultos',
  'denissedekalafesenorasenora': 'denisse-de-kalafe-senora-senora-acordes-ocultos',
  'denissedekalafesenorasenoraacordesocultos': 'denisse-de-kalafe-senora-senora-acordes-ocultos',
  'denissedekalafe': 'denisse-de-kalafe-senora-senora-acordes-ocultos',
  'tocabanpara50personasneunbarmientras': 'natalie-imbruglia-torn-acordes-ocultos',
  'tocabanpara50personas': 'natalie-imbruglia-torn-acordes-ocultos',
  'tocabanpara50personasquegenerounhimno': 'natalie-imbruglia-torn-acordes-ocultos',
  'tocaban-para-50-personas-en-un-bar-mientras-su-cancion-mas-intima-conquistaba-el-planeta': 'natalie-imbruglia-torn-acordes-ocultos',
  'natalie-imbruglia-torn': 'natalie-imbruglia-torn-acordes-ocultos',
  'natalieimbrugliatorn': 'natalie-imbruglia-torn-acordes-ocultos',
  'natalieimbrugliatornacordesocultos': 'natalie-imbruglia-torn-acordes-ocultos',
  'torn': 'natalie-imbruglia-torn-acordes-ocultos',
  'delaceldayelrepudiosocialacomponerelmayorhimnodedignidaddelpoplatino': 'gloria-trevi-todos-me-miran-acordes-ocultos',
  'de-la-celda-y-el-repudio-social-a-componer-el-mayor-himno-de-dignidad-del-pop-latino': 'gloria-trevi-todos-me-miran-acordes-ocultos',
  'gloria-trevi-todos-me-miran-acordes-ocultos': 'gloria-trevi-todos-me-miran-acordes-ocultos',
  'gloria-trevi-todos-me-miran': 'gloria-trevi-todos-me-miran-acordes-ocultos',
  'gloriatrevitodosmemiran': 'gloria-trevi-todos-me-miran-acordes-ocultos',
  'gloriatrevitodosmemiranacordesocultos': 'gloria-trevi-todos-me-miran-acordes-ocultos',
  'todos-me-miran': 'gloria-trevi-todos-me-miran-acordes-ocultos',
  'todosmemiran': 'gloria-trevi-todos-me-miran-acordes-ocultos',
  'unallamadaaunaactrizdesconocidacreolacancionquesalvoelhonordeunabandamarginada': 'gladys-knight-midnight-train-to-georgia-acordes-ocultos',
  'una-llamada-a-una-actriz-desconocida-creo-la-cancion-que-salvo-el-honor-de-una-banda-marginada': 'gladys-knight-midnight-train-to-georgia-acordes-ocultos',
  'gladys-knight-midnight-train-to-georgia-acordes-ocultos': 'gladys-knight-midnight-train-to-georgia-acordes-ocultos',
  'gladys-knight-midnight-train-to-georgia': 'gladys-knight-midnight-train-to-georgia-acordes-ocultos',
  'gladysknightmidnighttraintogeorgia': 'gladys-knight-midnight-train-to-georgia-acordes-ocultos',
  'gladysknightmidnighttraintogeorgiaacordesocultos': 'gladys-knight-midnight-train-to-georgia-acordes-ocultos',
  'midnight-train-to-georgia': 'gladys-knight-midnight-train-to-georgia-acordes-ocultos',
  'midnighttraintogeorgia': 'gladys-knight-midnight-train-to-georgia-acordes-ocultos',
  'tuvolavozmasperfectadeuncontinenteperosumayorbatallafuesobrevivirasupropiafragilidad': 'jose-jose-lo-pasado-pasado-catedrales-de-leyenda',
  'tuvo-la-voz-mas-perfecta-de-un-continente-pero-su-mayor-batalla-fue-sobrevivir-a-su-propia-fragilidad': 'jose-jose-lo-pasado-pasado-catedrales-de-leyenda',
  'jose-jose-lo-pasado-pasado-catedrales-de-leyenda': 'jose-jose-lo-pasado-pasado-catedrales-de-leyenda',
  'josejoselopasadopasadocatedralesdeleyenda': 'jose-jose-lo-pasado-pasado-catedrales-de-leyenda',
  'jose-jose-lo-pasado-pasado': 'jose-jose-lo-pasado-pasado-catedrales-de-leyenda',
  'josejoselopasadopasado': 'jose-jose-lo-pasado-pasado-catedrales-de-leyenda',
  'lo-pasado-pasado': 'jose-jose-lo-pasado-pasado-catedrales-de-leyenda',
  'lopasadopasado': 'jose-jose-lo-pasado-pasado-catedrales-de-leyenda',
  'elacordequesostuvoaunpadre': 'eric-clapton-tears-in-heaven-acordes-ocultos',
  'john-lennon-jealous-guy-acordes-ocultos': 'john-lennon-jealous-guy-acordes-ocultos',
  'elsecretodejealousguy': 'john-lennon-jealous-guy-acordes-ocultos'
};


/**
 * Normalizes a raw Supabase row into our standardized StoryItem
 */
function normalizeSupabaseRow(row: any): StoryItem {
  const pp = row.production_plan || {};
  const story = pp.story || {};
  const files = pp.files || {};
  const cloudflare = files.cloudflare || {};

  // Extract clean title & artist
  let title = row.title || 'Sin título';
  let artist = pp.artist || row.music_artist || '';
  
  // Clean up title if it contains pipes or branding
  if (title.includes('|')) {
    const parts = title.split('|').map((p: string) => p.trim());
    title = parts[0];
    if (!artist && parts.length > 2) {
      artist = parts[2];
    }
  }

  // Derive slug
  let slug = pp.slug || (pp.story && pp.story.slug) || slugify(title);
  if (!slug) slug = `historia-${row.id}`;

  const categoryId = pp.topic || story.topic || 'acordes-ocultos';
  const category = getCategoryInfo(categoryId);

  // Extract media URLs (prioritizing ultra-fast local WebP CDN covers)
  let coverUrl =
    (availableCovers.has(slug) ? `/covers/${slug}.webp` : null) ||
    row.image_url ||
    cloudflare.cover ||
    (files.assets && files.assets.find((a: any) => a.type === 'cover')?.url) ||
    '/assets/substack_header_banner.jpg';

  const videoUrl =
    row.video_url ||
    row.source_url ||
    cloudflare.video ||
    (files.assets && files.assets.find((a: any) => a.type === 'video')?.url);

  const tiktokVideoUrl =
    cloudflare.tiktok_video ||
    cloudflare.video_tiktok ||
    (files.assets && files.assets.find((a: any) => a.type === 'tiktok_video')?.url);

  const teaserUrl =
    pp.story_teaser_url ||
    row.teaser_url ||
    cloudflare.story_teaser;

  const audioUrl =
    pp.music?.audio_path ||
    story.music?.audio_path ||
    cloudflare.audio;

  // Extract content / text
  const content =
    row.web_article ||
    pp.publication?.description ||
    row.instagram_caption ||
    row.tiktok_script ||
    '';

  // Extract scenes
  let scenes: Scene[] = [];
  if (Array.isArray(story.scenes)) {
    scenes = story.scenes.map((s: any, idx: number) => ({
      number: s.scene_id || idx + 1,
      text: s.narrative_text || s.text || '',
      image: s.visual_resource?.image_url || s.image || undefined,
      duration: s.duration || (s.end_time_seconds ? s.end_time_seconds - s.start_time_seconds : undefined)
    }));
  } else if (Array.isArray(pp.scenes)) {
    scenes = pp.scenes.map((s: any, idx: number) => ({
      number: s.scene_id || idx + 1,
      text: s.narrative_text || '',
      image: s.visual_resource?.image_url || undefined,
      duration: s.end_time_seconds ? s.end_time_seconds - s.start_time_seconds : undefined
    }));
  }

  const heroImageUrl =
    (availableHeroes.has(slug) ? `/images/heroes/${slug}.webp` : null) ||
    pp.hero_image ||
    cloudflare.hero_banner ||
    (slug.includes('pantoja') || slug.includes('paralizo') ? '/images/hero-pantoja-featured.webp' : undefined);

  return {
    id: String(row.id),
    slug,
    title,
    artist,
    songTitle: pp.music?.title || story.music?.title || undefined,
    category: category.id,
    categoryLabel: category.name,
    hook: story.hook || undefined,
    anecdote: story.anecdote || undefined,
    content,
    summary: content ? extractCleanSummary(content) : undefined,
    coverUrl,
    heroImageUrl,
    teaserUrl,
    videoUrl,
    tiktokVideoUrl,
    audioUrl,
    spotifyUrl: pp.music?.spotify_url || story.music?.spotify_url || undefined,
    instagramUrl: pp.instagram_reel_url || pp.instagram_url || row.instagram_url || undefined,
    hashtags: pp.hashtags || [],
    publishedAt: row.created_at || row.published_at || new Date().toISOString(),
    durationSeconds: pp.duration_seconds || 90,
    scenes: scenes.length > 0 ? scenes : undefined,
    extraImages: Array.isArray(pp.extra_images) ? pp.extra_images : undefined,
    isHidden: row.status === 'hidden' || Boolean(pp.hidden) || Boolean(pp.is_hidden) || Boolean(story.hidden),
    views: typeof pp.views === 'number' ? pp.views : undefined,
    reach: typeof pp.reach === 'number' ? pp.reach : undefined,
    igLikes: typeof pp.ig_likes === 'number' ? pp.ig_likes : undefined,
    igPublishedAt: pp.ig_published_at || undefined,
    isLatestReel: Boolean(pp.is_latest_reel),
    social: pp.social || undefined,
    source: 'supabase'
  };
}

/**
 * Loads rich markdown chronicles from compiled dataset
 */
function loadLocalArticles(): Record<string, string> {
  return chroniclesMap as Record<string, string>;
}

function loadLocalEnglishArticles(): Record<string, string> {
  return (chroniclesEnMap || {}) as Record<string, string>;
}

/**
 * Loads local fallback stories from `src/data/generated/`
 */
function loadLocalGeneratedStories(): StoryItem[] {
  const stories: StoryItem[] = [];
  try {
    const dataDir = path.resolve(process.cwd(), '../src/data/generated');
    if (fs.existsSync(dataDir)) {
      const files = fs.readdirSync(dataDir).filter(f => f.endsWith('.json') && !f.endsWith('-tiktok.json'));
      for (const file of files) {
        try {
          const raw = JSON.parse(fs.readFileSync(path.join(dataDir, file), 'utf-8'));
          const slug = file.replace('.json', '');
          const cat = getCategoryInfo(raw.topic || raw.category);
          stories.push({
            id: `local-${slug}`,
            slug,
            title: raw.title || slug,
            artist: raw.artist || raw.music?.artist || '',
            songTitle: raw.music?.title || '',
            category: cat.id,
            categoryLabel: cat.name,
            hook: raw.hook,
            anecdote: raw.anecdote,
            content: raw.anecdote || raw.editorial_post || '',
            summary: raw.anecdote ? raw.anecdote.slice(0, 200) + '...' : '',
            coverUrl: availableCovers.has(slug) ? `/covers/${slug}.webp` : `/brand/acordes-ocultos-logo-sm.webp`,
            hashtags: raw.hashtags || [],
            publishedAt: new Date().toISOString(),
            durationSeconds: 90,
            scenes: raw.scenes || [],
            source: 'local'
          });
        } catch (e) {
          // ignore corrupted json
        }
      }
    }
  } catch (err) {
    console.warn('Could not read local generated data:', err);
  }
  return stories;
}

/**
 * Fetches all stories, prioritizing cloud Supabase data with local fallback.
 * By default filters out hidden stories unless includeHidden is true.
 */
export async function getAllStories(options: { includeHidden?: boolean } = {}): Promise<StoryItem[]> {
  // Return cached result if available and fresh (bypasses redundant computation)
  if (!options.includeHidden && cachedStories && (Date.now() - cachedStories.timestamp < CACHE_TTL_MS)) {
    return cachedStories.data;
  }

  let items: StoryItem[] = [];

  // Always prioritize live catalog from Cloudflare R2 with immediate fallback to precompiled catalog
  try {
    const { getFromR2 } = await import('./r2');
    const r2Data = await getFromR2<any[]>('catalog/stories_catalog.json');
    if (Array.isArray(r2Data) && r2Data.length > 0) {
      items = r2Data.map(item => {
        const copy = { ...item } as StoryItem;
        if (typeof copy.category === 'object' && copy.category !== null) {
          copy.category = (copy.category as any).id || (copy.category as any).topic || 'acordes-ocultos';
        }
        return copy;
      });
    }
  } catch (_) {
    // Fallback below
  }

  if (items.length === 0 && Array.isArray(storiesCatalogFallback) && storiesCatalogFallback.length > 0) {
    items = storiesCatalogFallback.map(item => {
      const copy = { ...item } as StoryItem;
      if (typeof copy.category === 'object' && copy.category !== null) {
        copy.category = (copy.category as any).id || (copy.category as any).topic || 'acordes-ocultos';
      }
      return copy;
    });
  }

  // If includeHidden is requested (e.g. from admin panel), optionally merge any unpublished rows from Supabase
  if (options.includeHidden) {
    const localArticles = loadLocalArticles();
    try {
      const { data, error } = await supabase
        .from('published_news')
        .select('id, title, status, image_url, video_url, created_at, production_plan')
        .order('created_at', { ascending: false });

    if (!error && Array.isArray(data) && data.length > 0) {
      // Filter stories that have a title and some media or production plan
      const filtered = data.filter(r => r.title && (r.image_url || r.video_url || r.production_plan));
      
      // Deduplicate by slug, giving precedence to rows with instagramUrl and public status
      const itemsBySlug = new Map<string, { item: StoryItem; row: any }>();
      for (const row of filtered) {
        const item = normalizeSupabaseRow(row);
        const existing = itemsBySlug.get(item.slug);
        if (!existing) {
          itemsBySlug.set(item.slug, { item, row });
        } else {
          // If the existing entry doesn't have an instagramUrl but current one does, replace it!
          if (!existing.item.instagramUrl && item.instagramUrl) {
            itemsBySlug.set(item.slug, { item, row });
          }
        }
      }

      for (const { item, row } of itemsBySlug.values()) {

        const itemSlugClean = item.slug.replace(/[^a-z0-9]/g, '');
        const itemSongClean = item.songTitle ? slugify(item.songTitle).replace(/[^a-z0-9]/g, '') : '';
        const itemArtistClean = item.artist ? slugify(item.artist).replace(/[^a-z0-9]/g, '') : '';

        // Check if there is an extended markdown article locally matching this story
        const matchingArticleKey =
          CHRONICLE_ALIASES[item.slug] ||
          Object.keys(localArticles).find(k => {
            const kClean = k.replace(/[^a-z0-9]/g, '');
            // Exact or substring slug match
            if (kClean === itemSlugClean || kClean.includes(itemSlugClean) || itemSlugClean.includes(kClean)) {
              return true;
            }
            // Song title match + artist match (prevents cross-contamination of different songs by same artist)
            if (itemSongClean.length >= 4 && kClean.includes(itemSongClean)) {
              if (itemArtistClean.length < 3 || kClean.includes(itemArtistClean.slice(0, 5))) {
                return true;
              }
            }
            // Artist match + key words from slug
            if (itemArtistClean.length >= 4 && kClean.includes(itemArtistClean)) {
              const slugWords = item.slug.split(/[^a-z0-9]+/).filter(w => w.length >= 5);
              if (slugWords.length > 0 && slugWords.some(w => kClean.includes(w))) {
                return true;
              }
            }
            return false;
          });

        if (matchingArticleKey && localArticles[matchingArticleKey]) {
          item.articleSlug = matchingArticleKey;
          const isCustomEdited = Boolean(row.production_plan?.custom_article);
          if (!isCustomEdited || !item.content || item.content.length < 1000) {
            item.content = localArticles[matchingArticleKey];
            item.summary = extractCleanSummary(item.content);
          }
        }

        // Ensure coverUrl always uses local WebP if available under any of the story's slugs or aliases
        if (!item.coverUrl.startsWith('/covers/')) {
          const altCoverSlug = [
            item.slug,
            item.articleSlug,
            row.production_plan?.article_slug,
            row.production_plan?.story?.slug,
            CHRONICLE_ALIASES[item.slug]
          ].find(s => s && availableCovers.has(s));
          if (altCoverSlug) {
            item.coverUrl = `/covers/${altCoverSlug}.webp`;
          }
        }

        const existingIdx = items.findIndex(it => {
          if (it.id === item.id) return true;
          if (it.slug === item.slug) return true;
          const itSlugClean = (it.slug || '').replace(/[^a-z0-9]/g, '');
          const itemSlugClean = (item.slug || '').replace(/[^a-z0-9]/g, '');
          if (itSlugClean && itemSlugClean && itSlugClean === itemSlugClean) return true;
          if (it.articleSlug && item.articleSlug && it.articleSlug === item.articleSlug) return true;
          if (it.title && item.title && slugify(it.title) === slugify(item.title)) return true;
          return false;
        });
        if (existingIdx >= 0) {
          if (item.instagramUrl && !items[existingIdx].instagramUrl) {
            items[existingIdx].instagramUrl = item.instagramUrl;
          }
          if (item.content && (!items[existingIdx].content || items[existingIdx].content.length < 500)) {
            items[existingIdx].content = item.content;
          }
          if (item.articleSlug && !items[existingIdx].articleSlug) {
            items[existingIdx].articleSlug = item.articleSlug;
          }
        } else {
          items.unshift(item);
        }
      }
    }
  } catch (err) {
    console.warn('Supabase fetch failed/restricted, relying on R2 catalog:', err);
  }
  }

  // If both R2 and fallback failed, use local generated stories
  if (items.length === 0) {
    items = loadLocalGeneratedStories();
  }

  // Hydrate content, articleSlug, summary and local WebP coverUrl for catalog items
  const localArticlesForCatalog = loadLocalArticles();
  const localEnglishArticles = loadLocalEnglishArticles();
  const trackerData = Array.isArray(secretChordsTracker) ? secretChordsTracker : [];

  for (const item of items) {
    const rawAny = item as any;
    if (!item.content && rawAny.articleMarkdown) {
      item.content = rawAny.articleMarkdown;
    }
    if (!item.tiktokVideoUrl && rawAny.videoTiktokUrl) {
      item.tiktokVideoUrl = rawAny.videoTiktokUrl;
    }
    const itemSlugClean = (item.slug || '').replace(/[^a-z0-9]/g, '');
    const itemSongClean = item.songTitle ? slugify(item.songTitle).replace(/[^a-z0-9]/g, '') : '';
    const itemArtistClean = item.artist ? slugify(item.artist).replace(/[^a-z0-9]/g, '') : '';

    const matchedKey =
      (item.articleSlug && localArticlesForCatalog[item.articleSlug] ? item.articleSlug : null) ||
      (localArticlesForCatalog[item.slug] ? item.slug : null) ||
      (CHRONICLE_ALIASES[item.slug] && localArticlesForCatalog[CHRONICLE_ALIASES[item.slug]] ? CHRONICLE_ALIASES[item.slug] : null) ||
      Object.keys(localArticlesForCatalog).find(k => {
        const kClean = k.replace(/[^a-z0-9]/g, '');
        if (kClean === itemSlugClean || kClean.includes(itemSlugClean) || itemSlugClean.includes(kClean)) {
          return true;
        }
        if (itemSongClean.length >= 4 && kClean.includes(itemSongClean)) {
          if (itemArtistClean.length < 3 || kClean.includes(itemArtistClean.slice(0, 5))) {
            return true;
          }
        }
        return false;
      });

    if (matchedKey && localArticlesForCatalog[matchedKey]) {
      item.articleSlug = matchedKey;
      if (!item.content || item.content.length < 1000) {
        item.content = localArticlesForCatalog[matchedKey];
      }
    }
    if (!item.summary && item.content) {
      item.summary = extractCleanSummary(item.content);
    }
    if (!item.coverUrl || !item.coverUrl.startsWith('/covers/')) {
      const altCover = [item.slug, item.articleSlug].find(s => s && availableCovers.has(s));
      if (altCover) {
        item.coverUrl = `/covers/${altCover}.webp`;
      }
    }
    if (!item.heroImageUrl || item.heroImageUrl.startsWith('/covers/')) {
      const altHero = [item.slug, item.articleSlug].find(s => s && availableHeroes.has(s));
      if (altHero) {
        item.heroImageUrl = `/images/heroes/${altHero}.webp`;
      }
    }
    const promoPoster =
      (item.articleSlug && (availablePromosMap as Record<string, string>)[item.articleSlug]) ||
      (item.slug && (availablePromosMap as Record<string, string>)[item.slug]) ||
      undefined;
    if (promoPoster) {
      item.promoPosterUrl = promoPoster;
    }

    // Hydrate English content & Secret Chords metadata
    const matchedKeyEn =
      (item.articleSlug && localEnglishArticles[item.articleSlug] ? item.articleSlug : null) ||
      (localEnglishArticles[item.slug] ? item.slug : null) ||
      (CHRONICLE_ALIASES[item.slug] && localEnglishArticles[CHRONICLE_ALIASES[item.slug]] ? CHRONICLE_ALIASES[item.slug] : null) ||
      Object.keys(localEnglishArticles).find(k => {
        const kClean = k.replace(/[^a-z0-9]/g, '');
        if (kClean === itemSlugClean || kClean.includes(itemSlugClean) || itemSlugClean.includes(kClean)) {
          return true;
        }
        if (itemSongClean.length >= 4 && kClean.includes(itemSongClean)) {
          if (itemArtistClean.length < 3 || kClean.includes(itemArtistClean.slice(0, 5))) {
            return true;
          }
        }
        return false;
      });

    if (matchedKeyEn && localEnglishArticles[matchedKeyEn]) {
      item.contentEn = localEnglishArticles[matchedKeyEn];
      item.summaryEn = extractCleanSummary(item.contentEn);
      if (ENGLISH_COVER_OVERRIDES[matchedKeyEn]) {
        item.coverUrlEn = ENGLISH_COVER_OVERRIDES[matchedKeyEn];
      }

      const fm = parseFrontmatter(item.contentEn);
      if (fm.title && !item.titleEn) {
        item.titleEn = fm.title;
      }
      if (fm.slug && !item.slugEn) {
        item.slugEn = fm.slug;
      }
      if (fm.description && !item.hookEn) {
        item.hookEn = fm.description;
      }
    }

    const trackerMatch = trackerData.find((t: any) =>
      t.slug_es === item.slug ||
      t.slug_es === item.articleSlug ||
      t.slug_en === item.slug ||
      (item.slug && item.slug.length >= 8 && t.slug_es && t.slug_es.startsWith(item.slug)) ||
      (item.articleSlug && item.articleSlug.includes(t.slug_es || '____')) ||
      (item.articleSlug && t.slug_en && t.slug_en.startsWith(item.articleSlug.replace(/-(acordes-ocultos|destellos-de-gloria|forjados-en-el-barro)$/, ''))) ||
      (t.song && item.songTitle && t.song.toLowerCase() === item.songTitle.toLowerCase())
    );

    if (trackerMatch) {
      if (trackerMatch.title_en) item.titleEn = trackerMatch.title_en;
      if (trackerMatch.hook_en) item.hookEn = trackerMatch.hook_en;
      if (trackerMatch.slug_en) item.slugEn = trackerMatch.slug_en;
      if (trackerMatch.r2_video_url) item.videoUrlEn = trackerMatch.r2_video_url;
      // R2 catalog is the live runtime source of truth (can set or explicitly clear to null).
      // Only fall back to static tracker when R2 has never initialized the field (undefined).
      if (item.instagramUrlEn === undefined && trackerMatch.instagram_shortcode_en) {
        item.instagramUrlEn = `https://www.instagram.com/reel/${trackerMatch.instagram_shortcode_en}/`;
      }
      if (item.igPublishedAtEn === undefined && trackerMatch.published_date_en) {
        item.igPublishedAtEn = trackerMatch.published_date_en;
      }
    }
  }

  // Filter out hidden stories unless explicitly requested (e.g. from admin panel).
  // Public Spanish catalog strictly requires an associated Spanish Instagram Reel (zero spoilers, only officially released content)
  if (!options.includeHidden) {
    items = items.filter(item => {
      if (item.isHidden) return false;
      return hasValidInstagramUrl(item.instagramUrl);
    });
  }

  // Sort chronologically:
  // Stories with the newest publication date (igPublishedAt or publishedAt) appear first.
  // Ties broken by highest views count.
  items.sort((a, b) => {
    const timeA = new Date(a.igPublishedAt || a.publishedAt || 0).getTime() || 0;
    const timeB = new Date(b.igPublishedAt || b.publishedAt || 0).getTime() || 0;
    if (timeB !== timeA) {
      return timeB - timeA;
    }
    const viewsA = typeof a.views === 'number' ? a.views : 0;
    const viewsB = typeof b.views === 'number' ? b.views : 0;
    return viewsB - viewsA;
  });

  // Deduplication safety pass to guarantee no repeated stories or chronicles in web views
  // Always prefer visible (non-hidden) entries and entries with valid reels over hidden duplicates (e.g. TikTok cuts)
  const seenMap = new Map<string, number>();
  const uniqueItems: StoryItem[] = [];
  for (const it of items) {
    const canonicalKey = it.articleSlug || it.slug || it.id;
    const existingIdx = seenMap.get(canonicalKey);
    if (existingIdx === undefined) {
      seenMap.set(canonicalKey, uniqueItems.length);
      uniqueItems.push(it);
    } else {
      const existing = uniqueItems[existingIdx];
      const existingScore =
        (existing.isHidden ? 0 : 2) +
        (hasValidInstagramUrl(existing.instagramUrl) ? 1 : 0) +
        (hasValidInstagramUrl(existing.instagramUrlEn) ? 1 : 0);
      const currentScore =
        (it.isHidden ? 0 : 2) +
        (hasValidInstagramUrl(it.instagramUrl) ? 1 : 0) +
        (hasValidInstagramUrl(it.instagramUrlEn) ? 1 : 0);
      if (currentScore > existingScore) {
        uniqueItems[existingIdx] = it;
      }
    }
  }
  items = uniqueItems;

  // Dynamically determine the latest Instagram Reel:
  // Find the story with the most recent publication timestamp (igPublishedAt or publishedAt)
  let newestStory: StoryItem | null = null;
  let newestTime = -Infinity;

  for (const item of items) {
    if (item.instagramUrl) {
      const time = new Date(item.igPublishedAt || item.publishedAt).getTime();
      if (time > newestTime) {
        newestTime = time;
        newestStory = item;
      }
    }
  }

  // Set isLatestReel = true ONLY for the dynamically detected newest story
  for (const item of items) {
    item.isLatestReel = Boolean(newestStory && item.id === newestStory.id);
  }

  // Cache in-memory for serverless instances (prevents redundant network queries)
  if (!options.includeHidden && items.length > 0) {
    cachedStories = {
      data: items,
      timestamp: Date.now()
    };
  }

  return items;
}

export async function getStoryBySlug(slug: string, options: { includeHidden?: boolean } = {}): Promise<StoryItem | null> {
  const all = await getAllStories(options);
  const normalizedSlug = slugify(slug);
  return all.find(s => 
    s.slug === slug || 
    slugify(s.slug) === normalizedSlug || 
    s.id === slug ||
    (s.slugEn && (s.slugEn === slug || slugify(s.slugEn) === normalizedSlug)) ||
    (s.articleSlug && (s.articleSlug === slug || slugify(s.articleSlug) === normalizedSlug))
  ) || null;
}

export function hasValidInstagramUrl(url?: string | null): boolean {
  if (typeof url !== 'string') return false;
  const u = url.trim();
  return u.length > 0 && (u.includes('instagram.com/reel/') || u.includes('instagram.com/p/'));
}

export function normalizeInstagramReelInput(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // 1. Bare Reel ID / shortcode (e.g. "DfXItzBxR_0" or "De4CFXVRvBm")
  if (/^[a-zA-Z0-9_-]{6,32}$/.test(trimmed)) {
    return `https://www.instagram.com/reel/${trimmed}/`;
  }

  // 2. Partial path like "reel/DfXItzBxR_0" or "/p/DfXItzBxR_0/"
  const partialMatch = trimmed.match(/^\/?(reel|reels|p)\/([a-zA-Z0-9_-]{6,32})/i);
  if (partialMatch) {
    const kind = partialMatch[1].toLowerCase() === 'p' ? 'p' : 'reel';
    return `https://www.instagram.com/${kind}/${partialMatch[2]}/`;
  }

  // 3. Full or domain-only Instagram URL (including optional username prefix like /secretchords72/reel/ID)
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const urlMatch = withProto.match(/^https?:\/\/(?:www\.|m\.)?instagram\.com\/(?:[a-zA-Z0-9_.]+\/)?(reel|reels|p)\/([a-zA-Z0-9_-]{6,32})/i);
  if (urlMatch) {
    const kind = urlMatch[1].toLowerCase() === 'p' ? 'p' : 'reel';
    return `https://www.instagram.com/${kind}/${urlMatch[2]}/`;
  }

  return '';
}

export function isPublishedEnglishStory(s?: StoryItem | null): boolean {
  return Boolean(s && s.contentEn && hasValidInstagramUrl(s.instagramUrlEn) && !s.isHiddenEn);
}

export async function getAllEnglishStories(options: { includeHidden?: boolean } = {}): Promise<StoryItem[]> {
  const all = await getAllStories({ includeHidden: true });
  let english = all.filter(s => Boolean(s.contentEn));
  if (!options.includeHidden) {
    english = english.filter(s => isPublishedEnglishStory(s));
  }
  english.sort((a, b) => {
    const timeA = new Date(a.igPublishedAtEn || a.igPublishedAt || a.publishedAt || 0).getTime() || 0;
    const timeB = new Date(b.igPublishedAtEn || b.igPublishedAt || b.publishedAt || 0).getTime() || 0;
    if (timeB !== timeA) return timeB - timeA;
    const viewsA = typeof a.views === 'number' ? a.views : 0;
    const viewsB = typeof b.views === 'number' ? b.views : 0;
    return viewsB - viewsA;
  });
  return english;
}

export async function getFeaturedStory(): Promise<StoryItem | null> {
  const all = await getAllStories({ includeHidden: false });
  return all[0] || null;
}

