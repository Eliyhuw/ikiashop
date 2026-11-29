import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, Platform, Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from "react-native";

// Animations courtes (< 250 ms, sous le seuil de Doherty de 400 ms) et rares : seulement sur les actions importantes.
const native = Platform.OS !== "web";

/** Pression élastique : le bouton rétrécit légèrement puis revient avec un petit rebond. */
export function PressScale({ children, style, pressedScale = 0.97, ...props }: Omit<PressableProps, "style" | "children"> & { children: ReactNode | ((state: { pressed: boolean; hovered: boolean }) => ReactNode); style?: StyleProp<ViewStyle> | ((state: { pressed: boolean; hovered: boolean }) => StyleProp<ViewStyle>); pressedScale?: number }) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (value: number, bounce: boolean) => Animated.spring(scale, { toValue: value, useNativeDriver: native, speed: bounce ? 22 : 40, bounciness: bounce ? 9 : 0 }).start();
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable {...props} onPressIn={(e) => { to(pressedScale, false); props.onPressIn?.(e); }} onPressOut={(e) => { to(1, true); props.onPressOut?.(e); }} style={style as never}>
        {children as never}
      </Pressable>
    </Animated.View>
  );
}

/** Pulsation de confirmation : grossit puis revient quand `trigger` change (ex. nombre d'articles du panier). */
export function Pulse({ trigger, children, style }: { trigger: unknown; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const scale = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    Animated.sequence([
      Animated.timing(scale, { toValue: 1.22, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: native }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: native, speed: 18, bounciness: 12 }),
    ]).start();
  }, [trigger, scale]);
  return <Animated.View style={[{ transform: [{ scale }] }, style]}>{children}</Animated.View>;
}

/** Apparition « révélée » : le contenu glisse de bas en haut derrière un masque (overflow caché) et s'affiche en fondu. */
export function Reveal({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(progress, { toValue: 1, duration: 220, delay, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start(); }, [progress, delay]);
  return (
    <Animated.View style={[{ overflow: "hidden" }, style]}>
      <Animated.View style={{ opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>{children}</Animated.View>
    </Animated.View>
  );
}

/** Changement d'icône en fondu avec léger flou (le flou n'existe que sur le web ; sur mobile : fondu + zoom). */
export function IconSwap({ a, b, showB }: { a: ReactNode; b: ReactNode; showB: boolean }) {
  const mix = useRef(new Animated.Value(showB ? 1 : 0)).current;
  useEffect(() => { Animated.timing(mix, { toValue: showB ? 1 : 0, duration: 180, easing: Easing.inOut(Easing.quad), useNativeDriver: native }).start(); }, [showB, mix]);
  const blur = (v: Animated.AnimatedInterpolation<number>) => Platform.OS === "web" ? ({ filter: v } as object) : {};
  return (
    <Animated.View style={{ width: 22, height: 22, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={[{ position: "absolute", opacity: mix.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ scale: mix.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] }) }] }, blur(mix.interpolate({ inputRange: [0, 1], outputRange: ["blur(0px)", "blur(4px)"] }) as never)]}>{a}</Animated.View>
      <Animated.View style={[{ position: "absolute", opacity: mix, transform: [{ scale: mix.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }, blur(mix.interpolate({ inputRange: [0, 1], outputRange: ["blur(4px)", "blur(0px)"] }) as never)]}>{b}</Animated.View>
    </Animated.View>
  );
}

/** Balayage « scanner » : une ligne lumineuse traverse le champ tant que `active` est vrai (recherche ou chargement API). */
export function Scanner({ active }: { active: boolean }) {
  const x = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const width = useRef(0);
  const loop = useRef<Animated.CompositeAnimation | null>(null);
  useEffect(() => {
    if (!active) { loop.current?.stop(); Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: native }).start(); return; }
    x.setValue(0);
    Animated.timing(opacity, { toValue: 1, duration: 120, useNativeDriver: native }).start();
    loop.current = Animated.loop(Animated.timing(x, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: native }));
    loop.current.start();
    return () => loop.current?.stop();
  }, [active, x, opacity]);
  return (
    <Animated.View pointerEvents="none" onLayout={(e) => { width.current = e.nativeEvent.layout.width; }} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden", opacity }}>
      <Animated.View style={{ position: "absolute", top: 0, bottom: 0, width: 64, flexDirection: "row", transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-64, Math.max(width.current, 360)] }) }] }}>
        <View style={{ flex: 1, backgroundColor: "rgba(200, 161, 101, 0.06)" }} />
        <View style={{ flex: 1, backgroundColor: "rgba(200, 161, 101, 0.16)" }} />
        <View style={{ flex: 1, backgroundColor: "rgba(200, 161, 101, 0.30)" }} />
        <View style={{ width: 2, backgroundColor: "rgb(44, 52, 89)" }} />
      </Animated.View>
    </Animated.View>
  );
}
