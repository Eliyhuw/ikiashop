import { ActivityIndicator, Pressable, View } from "react-native";
import { Text, ButtonText, Logo, BrandMark } from "../shared";
import { C, s } from "../shared";

export function SplashScreen({ onSkip }: { onSkip: () => void }) { return <View style={s.splash}><BrandMark /><Logo /><Text style={s.splashHeadline}>Le marché qui vous ressemble.</Text><Text style={s.splashSub}>Découvrez les articles de vendeurs indépendants près de chez vous.</Text><ActivityIndicator color={C.saffronDark} size="small" style={s.splashLoader} /><Pressable onPress={onSkip} style={({ pressed, hovered }) => [s.splashSkip, (pressed || hovered) && s.primaryHover]}><ButtonText style={s.splashSkipText}>Passer</ButtonText></Pressable></View>; }
