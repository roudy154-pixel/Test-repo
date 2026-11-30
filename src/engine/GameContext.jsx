import { createContext, useContext, useEffect, useMemo, useReducer } from 'react'
import { DATA } from '../data'
import { createGame } from './gameReducer.js'
import { loadSave, writeSave } from './storage.js'
import { setMuted } from './audio.js'

const Ctx = createContext(null)
export const game = createGame(DATA)

export function GameProvider({ children }) {
  const [state, dispatch] = useReducer(game.reducer, null, () => game.initialState(loadSave(game.config.storageKey)))

  // automatické ukládání (postup, XP, odznaky, odemčené věci, outfity, stav obou linií)
  useEffect(() => {
    writeSave(game.config.storageKey, { global: state.global, run: state.run })
  }, [state.global, state.run])

  useEffect(() => {
    setMuted(state.global.muted)
  }, [state.global.muted])

  const value = useMemo(() => ({ state, dispatch }), [state])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useGame = () => useContext(Ctx)
