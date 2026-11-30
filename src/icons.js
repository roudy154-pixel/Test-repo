// Mapa názvů ikon (z JSON dat) na Lucide komponenty – jen ty, které hra používá (malý bundle).
import {
  MessageCircle, Flame, Smile, Clock, Shirt, Palette, Gem, Crown, Beer, Annoyed, Bird, Music,
  Sparkles, Wand2, Star, Trophy, Zap, Heart, Users, Infinity as InfinityIcon, Lock, Medal, Award,
  Ruler, Footprints, ShieldCheck, Laugh, Brain, Smartphone,
} from 'lucide-react'

export const ICONS = {
  MessageCircle, Flame, Smile, Clock, Shirt, Palette, Gem, Crown, Beer, Annoyed, Bird, Music,
  Sparkles, Wand2, Star, Trophy, Zap, Heart, Users, Infinity: InfinityIcon, Lock, Medal, Award,
  Ruler, Footprints, ShieldCheck, Laugh, Brain, Smartphone,
}
export const icon = (name) => ICONS[name] || Star
