import { View } from "react-native";
import { ButtonRow } from "../shared/button-row";
import { Text, Icon, PrimaryButton, GhostButton, AppFrame } from "../shared";
import { C, s } from "../shared";

export function ConfirmationScreen({ orderId, onContinue, onOrders }: { orderId: string; onContinue: () => void; onOrders: () => void }) { return <AppFrame><View style={s.confirmation}><View style={s.confirmationIcon}><Icon name="check" size={38} color={C.mintInk} /></View><Text style={s.confirmationTitle}>Commande confirmée</Text><Text style={s.confirmationText}>Merci pour votre commande. Le vendeur a été notifié et vous serez livré prochainement.</Text><View style={s.confirmationCard}><Text style={s.confirmationLabel}>Numéro de commande</Text><Text style={s.confirmationOrder}>{orderId}</Text><Text style={s.confirmationPayment}>Paiement à la livraison</Text></View><ButtonRow balanced primary={<PrimaryButton label="Mes commandes" onPress={onOrders} icon="receipt-long" />} secondary={<GhostButton label="Continuer" onPress={onContinue} />} /></View></AppFrame>; }
