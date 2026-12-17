import React, { useState } from 'react';
import { m } from 'framer-motion';
import { 
  ShoppingBag, 
  Coins, 
  Diamond,
  Gift,
  Star,
  Lightning
} from '@phosphor-icons/react';
import { useGame } from '@/contexts/GameContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { GameCard } from '@/components/game/GameCard';
import { GameButton } from '@/components/game/GameButton';
import { GameDialog } from '@/components/game/GameDialog';
import { CurrencyPill } from '@/components/game/CurrencyPill';
import { ScreenHeader, ScreenShell } from '@/components/game/ScreenShell';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AssetImage } from '@/components/ui/asset-image';
import { CURRENCY_ICON_ASSETS } from '@/constants/economy.constants';

interface ShopItem {
  id: string;
  name: string;
  description: string;
  amount: number;
  price: number;
  currency: 'diamonds' | 'real';
  bonus?: number;
  popular?: boolean;
  bestValue?: boolean;
}

const COIN_PACKS: ShopItem[] = [
  { id: 'coins_1', name: 'Starterstapel', description: '10.000 Coins', amount: 10000, price: 10, currency: 'diamonds' },
  { id: 'coins_2', name: 'Silbervorrat', description: '50.000 Coins', amount: 50000, price: 45, currency: 'diamonds', bonus: 10 },
  { id: 'coins_3', name: 'Goldtresor', description: '150.000 Coins', amount: 150000, price: 120, currency: 'diamonds', bonus: 25, popular: true },
  { id: 'coins_4', name: 'Diamanten-Schatzkammer', description: '500.000 Coins', amount: 500000, price: 350, currency: 'diamonds', bonus: 40, bestValue: true },
  { id: 'coins_5', name: 'Königliches Vermögen', description: '1.500.000 Coins', amount: 1500000, price: 900, currency: 'diamonds', bonus: 50 },
];

const DIAMOND_PACKS: ShopItem[] = [
  { id: 'diamonds_1', name: 'Kleiner Beutel', description: '50 Diamanten', amount: 50, price: 0.99, currency: 'real' },
  { id: 'diamonds_2', name: 'Mittlerer Sack', description: '150 Diamanten', amount: 150, price: 2.99, currency: 'real', bonus: 10 },
  { id: 'diamonds_3', name: 'Große Truhe', description: '400 Diamanten', amount: 400, price: 6.99, currency: 'real', bonus: 20, popular: true },
  { id: 'diamonds_4', name: 'Schatzfund', description: '1.000 Diamanten', amount: 1000, price: 14.99, currency: 'real', bonus: 35, bestValue: true },
  { id: 'diamonds_5', name: 'Königlicher Hort', description: '2.500 Diamanten', amount: 2500, price: 34.99, currency: 'real', bonus: 50 },
];

const SPECIAL_OFFERS: ShopItem[] = [
  { id: 'special_1', name: 'Starterpaket', description: '5.000 Coins + 20 Diamanten', amount: 5000, price: 0.99, currency: 'real', popular: true },
];

interface ShopItemCardProps {
  item: ShopItem;
  onPurchase: (item: ShopItem) => void;
  canAfford: boolean;
  type: 'coins' | 'diamonds' | 'special';
}

const ShopItemCard: React.FC<ShopItemCardProps> = ({ item, onPurchase, canAfford, type }) => {
  const getIcon = () => {
    if (type === 'coins') return <AssetImage src={CURRENCY_ICON_ASSETS.coins} alt="" className="w-12 h-12 shrink-0" />;
    if (type === 'diamonds') return <AssetImage src={CURRENCY_ICON_ASSETS.diamonds} alt="" className="w-12 h-12 shrink-0" />;
    return <Gift size={48} weight="fill" className="shrink-0 text-accent" aria-hidden="true" />;
  };

  return (
    <m.div
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
    >
      <GameCard className={`relative bg-card/70 ${item.popular ? 'ring-2 ring-accent' : ''} ${item.bestValue ? 'ring-2 ring-primary' : ''}`}>
        {item.popular && (
          <Badge className="absolute -top-2 right-3 bg-accent text-primary-foreground text-xs">
            <Star size={10} weight="fill" className="mr-0.5" /> Beliebt
          </Badge>
        )}
        {item.bestValue && (
          <Badge className="absolute -top-2 right-3 bg-primary text-primary-foreground text-xs">
            <Lightning size={10} weight="fill" className="mr-0.5" /> Bestes Angebot
          </Badge>
        )}
        
        <div className="flex items-center gap-3 mb-3">
          {getIcon()}
          <div className="flex-1 min-w-0">
            <h2 className="font-bold text-foreground">{item.name}</h2>
            <p className="text-sm text-muted-foreground">{item.description}</p>
            {item.bonus && (
              <Badge variant="secondary" className="mt-1 text-xs bg-success-500/20 text-success-400">
                +{item.bonus}% Bonus
              </Badge>
            )}
          </div>
        </div>
        
        <GameButton
          onClick={() => onPurchase(item)}
          disabled={!canAfford}
          className="w-full disabled:opacity-100 disabled:text-muted-foreground"
          variant={canAfford ? 'gold' : 'outline'}
        >
          {item.currency === 'real' ? (
            <span>{item.price.toLocaleString('de-DE', { style: 'currency', currency: 'USD' })}</span>
          ) : (
            <span className="flex items-center gap-1">
              <AssetImage src={CURRENCY_ICON_ASSETS.diamonds} alt="" className="w-4 h-4" />
              {item.price}
            </span>
          )}
        </GameButton>
      </GameCard>
    </m.div>
  );
};

export const MainShopScreen: React.FC = () => {
  const { gameState, setGameState } = useGame();
  const { params } = useNavigation();
  // Der Diamanten-Knopf der TopBar übergibt shopTab: 'diamonds'.
  const [activeTab, setActiveTab] = useState<string>(params?.shopTab ?? 'coins');
  const [comingSoon, setComingSoon] = useState(false);

  const handlePurchase = (item: ShopItem) => {
    if (item.currency === 'diamonds') {
      if (gameState.diamonds < item.price) return;
      
      setGameState(prev => {
        if (!prev) return prev;
        const bonusAmount = item.bonus ? Math.floor(item.amount * (item.bonus / 100)) : 0;
        return {
          ...prev,
          diamonds: prev.diamonds - item.price,
          coins: prev.coins + item.amount + bonusAmount,
        };
      });
    } else {
      // Echtgeld-Käufe bräuchten einen Zahlungsanbieter; bis dahin nur ein Hinweis.
      setComingSoon(true);
    }
  };

  return (
    <ScreenShell>
      <ScreenHeader
        title="Shop"
        icon={<ShoppingBag size={28} weight="fill" />}
        subtitle="Hol dir Coins, Diamanten und Sonderangebote"
      />

      {/* Guthaben, einzeilig auch bei 320 px */}
      <div className="flex gap-3 mb-6" aria-label="Guthaben" role="group">
        <CurrencyPill currency="coins" value={gameState.coins} size="lg" className="flex-1" />
        <CurrencyPill currency="diamonds" value={gameState.diamonds} size="lg" className="flex-1" />
      </div>

      {/* Shop Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="w-full mb-4 bg-card/50">
          <TabsTrigger value="coins" className="flex-1 gap-1">
            <Coins size={16} weight="fill" /> Coins
          </TabsTrigger>
          <TabsTrigger value="diamonds" className="flex-1 gap-1">
            <Diamond size={16} weight="fill" /> Diamanten
          </TabsTrigger>
          <TabsTrigger value="special" className="flex-1 gap-1">
            <Gift size={16} weight="fill" /> Angebote
          </TabsTrigger>
        </TabsList>

        <TabsContent value="coins" className="mt-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {COIN_PACKS.map(item => (
              <ShopItemCard
                key={item.id}
                item={item}
                type="coins"
                onPurchase={handlePurchase}
                canAfford={gameState.diamonds >= item.price}
              />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="diamonds" className="mt-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {DIAMOND_PACKS.map(item => (
              <ShopItemCard
                key={item.id}
                item={item}
                type="diamonds"
                onPurchase={handlePurchase}
                canAfford={true} // Real money, always "affordable"
              />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="special" className="mt-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SPECIAL_OFFERS.map(item => (
              <ShopItemCard
                key={item.id}
                item={item}
                type="special"
                onPurchase={handlePurchase}
                canAfford={item.currency === 'real' || gameState.diamonds >= item.price}
              />
            ))}
          </div>
          <GameCard className="mt-4 bg-accent/10 border-accent/30 text-center">
            <Gift size={32} weight="fill" className="text-accent mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">
              Bald gibt es mehr Sonderangebote!
            </p>
          </GameCard>
        </TabsContent>
      </Tabs>

      <GameDialog
        open={comingSoon}
        onOpenChange={setComingSoon}
        title="Bald verfügbar"
        description="In-App-Käufe gibt es bald! Das hier ist eine Demo."
        actions={<GameButton onClick={() => setComingSoon(false)}>Verstanden</GameButton>}
      />
    </ScreenShell>
  );
};
