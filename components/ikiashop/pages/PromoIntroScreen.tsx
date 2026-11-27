import { useEffect, useRef, useState } from "react";
import { ImageBackground, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { AppFrame, Icon, Text } from "../shared";
import { s } from "../shared";
import type { Screen } from "../shared";

const cowrieImage = require("../../../assets/promo/cowrie-hero.png");

const slides = [
  {
    eyebrow: "BIENVENUE SUR IKIASHOP",
    title: "Le beau vient aussi de près.",
    copy: "Une sélection d’articles singuliers, imaginés par des vendeurs indépendants.",
  },
  {
    eyebrow: "VOTRE PREMIÈRE COMMANDE",
    title: "10% de réduction",
    copy: "Profitez de votre avantage de bienvenue et trouvez votre prochain coup de cœur.",
  },
  {
    eyebrow: "UN MARCHÉ QUI VOUS RESSEMBLE",
    title: "Des histoires à découvrir.",
    copy: "Explorez des boutiques locales, des créations authentiques et des essentiels choisis avec soin.",
  },
];

export function PromoIntroScreen({ navigate }: { navigate: (screen: Screen) => void }) {
  const { width } = useWindowDimensions();
  const sliderRef = useRef<ScrollView>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [sliderWidth, setSliderWidth] = useState(0);
  const pageWidth = sliderWidth || width;

  useEffect(() => {
    const timer = setInterval(() => {
      const nextSlide = (activeSlide + 1) % slides.length;
      setActiveSlide(nextSlide);
      sliderRef.current?.scrollTo({ x: nextSlide * pageWidth, animated: true });
    }, 5000);

    return () => clearInterval(timer);
  }, [activeSlide, pageWidth]);

  return (
    <AppFrame>
      <View style={s.promoImmersive}>
        <ScrollView
          ref={sliderRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onLayout={(event) => setSliderWidth(event.nativeEvent.layout.width)}
          onMomentumScrollEnd={(event) => {
            const nextSlide = Math.round(event.nativeEvent.contentOffset.x / pageWidth);
            setActiveSlide(Math.max(0, Math.min(slides.length - 1, nextSlide)));
          }}
        >
          {slides.map((slide) => (
            <ImageBackground key={slide.title} source={cowrieImage} style={[s.promoImmersiveSlide, { width: pageWidth }]} resizeMode="cover">
              <View style={s.promoImmersiveWash} />
              <View style={s.promoImmersiveTop}>
                <View style={s.promoImmersiveLogo}><Text style={s.promoImmersiveLogoText}>ikia</Text><Text style={s.promoImmersiveLogoAccent}>shop</Text></View>
                <Text style={s.promoImmersiveCounter}>{String(activeSlide + 1).padStart(2, "0")} / 03</Text>
              </View>
              <View style={s.promoImmersiveContent}>
                <Text style={s.promoImmersiveEyebrow}>{slide.eyebrow}</Text>
                <Text style={s.promoImmersiveTitle}>{slide.title}</Text>
                <Text style={s.promoImmersiveCopy}>{slide.copy}</Text>
                <View style={s.promoImmersiveActions}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Découvrir le catalogue" onPress={() => navigate("visitor")} style={({ pressed }) => [s.promoRoundButton, pressed && s.pressed]}>
                    <Icon name="arrow-forward" size={22} color="#292722" />
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Passer la présentation" onPress={() => navigate("visitor")} style={({ pressed }) => [s.promoTransparentButton, pressed && s.pressed]}>
                    <Text style={s.promoTransparentButtonText}>Découvrir le catalogue</Text>
                  </Pressable>
                </View>
                <View style={s.promoMinimalDots}>
                  {slides.map((item, index) => <View key={item.title} style={[s.promoMinimalDot, index === activeSlide && s.promoMinimalDotActive]} />)}
                </View>
              </View>
            </ImageBackground>
          ))}
        </ScrollView>
      </View>
    </AppFrame>
  );
}
