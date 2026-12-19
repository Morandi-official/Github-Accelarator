import {chapter,act,kindOf} from './lib.js'
import {chapters} from './story.js'
export {chapters}

export const chapterAt=i=>chapters[chapter(i)]
export const actAt=i=>chapterAt(i).acts[act(i)]
export const sceneAt=i=>actAt(i).scenes[kindOf(i)]
