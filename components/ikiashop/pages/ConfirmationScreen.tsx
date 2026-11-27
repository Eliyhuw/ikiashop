import { View } from "react-native";
import { Text, Icon, PrimaryButton, GhostButton, AppFrame } from "../shared";
import { C, s } from "../shared";

export function ConfirmationScreen({ orderId, onContinue, onOrders }: { orderId: string; onContinue: () => void; onOrders: () => void }) { return <AppFrame><View style={s.confirmation}><View style={s.confirmationIcon}><Icon name="check" size={38} color={C.mintInk} /></View><Text style={s.confirmationTitle}>Commande confirmée</Text><Text style={s.confirmationText}>Merci pour votre commande. Le vendeur a été notifié et vous serez livré prochainement.</Text><View style={s.confirmationCard}><Text style={s.confirmationLabel}>Numéro de commande</Text><Text style={s.confirmationOrder}>{orderId}</Text><Text style={s.confirmationPayment}>Paiement à la livraison</Text></View><PrimaryButton label="Voir mes commandes" onPress={onOrders} icon="receipt-long" /><GhostButton label="Continuer mes achats" onPress={onContinue} /></View></AppFrame>; }
