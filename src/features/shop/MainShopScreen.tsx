import { useState } from 'react';

import { useGame } from '@/contexts/GameContext';
import { useNavigation } from '@/contexts/NavigationContext';
import { GameCard } from '@/components/game/GameCard';
import { GameButton } from '@/components/game/GameButton';
import { GameDialog } from '@/components/game/GameDialog';
import { ScenePage } from '@/components/game/ScenePage';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AssetImage } from '@/components/ui/asset-image';
import { CURRENCY_ICON_ASSETS } from '@/constants/economy.constants';
import { ACHIEVEMENT_DIAMONDS, DAILY_CHALLENGE_DIAMONDS } from '@/lib/progression';
import { cn, formatAmount } from '@/lib/utils';

interface ShopItem {
  id: string;
  name: string;
  amount: number;
  /** Zugabe in Prozent. */
  bonus?: number;
  /** Liegt zusätzlich im Paket. */
  extraDiamonds?: number;
  price: number;
  currency: 'diamonds' | 'real';
  popular?: boolean;
  bestValue?: boolean;
}

const COIN_PACKS: ShopItem[] = [
  { id: 'coins_1', name: 'Starterstapel', amount: 10000, price: 10, currency: 'diamonds' },
  { id: 'coins_2', name: 'Silbervorrat', amount: 50000, price: 45, currency: 'diamonds', bonus: 10 },
  { id: 'coins_3', name: 'Goldtresor', amount: 150000, price: 120, currency: 'diamonds', bonus: 25, popular: true },
  { id: 'coins_4', name: 'Schatzkammer', amount: 500000, price: 350, currency: 'diamonds', bonus: 40 },
  { id: 'coins_5', name: 'Königliches Vermögen', amount: 1500000, price: 900, currency: 'diamonds', bonus: 50, bestValue: true },
];

const DIAMOND_PACKS: ShopItem[] = [
  { id: 'diamonds_1', name: 'Kleiner Beutel', amount: 50, price: 0.99, currency: 'real' },
  { id: 'diamonds_2', name: 'Mittlerer Sack', amount: 150, price: 2.99, currency: 'real', bonus: 10 },
  { id: 'diamonds_3', name: 'Große Truhe', amount: 400, price: 6.99, currency: 'real', bonus: 20, popular: true },
  { id: 'diamonds_4', name: 'Schatzfund', amount: 1000, price: 14.99, currency: 'real', bonus: 35 },
  { id: 'diamonds_5', name: 'Königlicher Hort', amount: 2500, price: 34.99, currency: 'real', bonus: 50, bestValue: true },
];

const STARTER_PACK: ShopItem = {
  id: 'special_1',
  name: 'Starterpaket',
  amount: 5000,
  extraDiamonds: 20,
  price: 0.99,
  currency: 'real',
};

/** Woher Diamanten kommen, solange man sie nicht kaufen kann. */
const DIAMOND_SOURCES = [
  ['Tagesaufgabe schaffen', `+${DAILY_CHALLENGE_DIAMONDS}`],
  ['Erfolg freischalten', `+${ACHIEVEMENT_DIAMONDS}`],
  ['Level aufsteigen', '+2'],
  ['Jedes fünfte Level', '+10'],
  ['Glücksfund beim Drehen', '+1'],
] as const;

/** Lage und Größe der Stücke im Haufen (links, unten, Kante in Pixeln), hinten zuerst. */
const PILE_SPOTS = [
  [43, 40, 46], [22, 32, 46], [64, 32, 46], [2, 18, 46], [84, 18, 46], [43, 22, 46], [20, 4, 46], [66, 4, 46], [43, 0, 46],
] as const;
/** Kleine Pakete: wenige, dafür große Stücke. */
const FEW_SPOTS: Record<number, readonly (readonly [number, number, number])[]> = {
  1: [[28, 4, 76]],
  3: [[36, 26, 60], [4, 4, 60], [68, 4, 60]],
};

function Pile({ icon, count }: { icon: string; count: number }) {
  return (
    <span className="shop-pile" aria-hidden="true">
      {(FEW_SPOTS[count] ?? PILE_SPOTS.slice(-count)).map(([left, bottom, size]) => (
        <AssetImage key={`${left}-${bottom}`} src={icon} alt="" style={{ left, bottom, width: size, height: size }} />
      ))}
    </span>
  );
}

/** Menge samt Zugabe. */
const total = (item: ShopItem) => item.amount + (item.bonus ? Math.floor(item.amount * (item.bonus / 100)) : 0);

interface ShopItemCardProps {
  item: ShopItem;
  /** Wie voll der Haufen ist, 1 bis 9. */
  size: number;
  goods: 'coins' | 'diamonds';
  affordable: boolean;
  onPurchase: (item: ShopItem) => void;
}

function ShopItemCard({ item, size, goods, affordable, onPurchase }: ShopItemCardProps) {
  const unit = goods === 'coins' ? 'Coins' : 'Diamanten';
  const price =
    item.currency === 'real'
      ? item.price.toLocaleString('de-DE', { style: 'currency', currency: 'USD' })
      : String(item.price);

  return (
    <GameCard className={cn('shop-item', item.bestValue && 'shop-item-best')}>
      <span className="h-6">
        {item.popular && <Badge className="shop-flag bg-accent text-accent-foreground">Beliebt</Badge>}
        {item.bestValue && <Badge className="shop-flag bg-snow text-primary-foreground">Bestes Angebot</Badge>}
      </span>
      <Pile icon={CURRENCY_ICON_ASSETS[goods]} count={size} />
      <h2 className="mt-2 text-base font-semibold">{item.name}</h2>
      <p className="shop-amount mt-1">
        {total(item).toLocaleString('de-DE')}
        <span className="sr-only"> {unit}</span>
      </p>
      <p className="mt-1 mb-3 min-h-5 text-sm">
        {item.extraDiamonds ? `und ${item.extraDiamonds} Diamanten` : item.bonus ? `mit ${item.bonus} % Bonus` : unit}
      </p>
      <GameButton
        onClick={() => onPurchase(item)}
        disabled={!affordable}
        aria-label={`${item.name} kaufen: ${price}${item.currency === 'diamonds' ? ' Diamanten' : ''}`}
        className="mt-auto w-full max-w-72 text-xl"
      >
        {item.currency === 'diamonds' && (
          <AssetImage src={CURRENCY_ICON_ASSETS.diamonds} alt="" className="size-5 object-contain" />
        )}
        {price}
      </GameButton>
    </GameCard>
  );
}

const PILE_SIZES = [1, 3, 5, 7, 9];

/** Der Tresor: Coins gegen Diamanten, Diamanten und Angebote noch ohne Kauf. */
export function MainShopScreen() {
  const { gameState, setGameState } = useGame();
  const { params } = useNavigation();
  // Der Diamanten-Knopf der TopBar übergibt shopTab: 'diamonds'.
  const [activeTab, setActiveTab] = useState<string>(params?.shopTab ?? 'coins');
  const [comingSoon, setComingSoon] = useState(false);

  const handlePurchase = (item: ShopItem) => {
    if (item.currency === 'diamonds') {
      setGameState((prev) => {
        if (!prev || prev.diamonds < item.price) return prev;
        return { ...prev, diamonds: prev.diamonds - item.price, coins: prev.coins + total(item) };
      });
    } else {
      // Echtgeld-Käufe bräuchten einen Zahlungsanbieter; bis dahin nur ein Hinweis.
      setComingSoon(true);
    }
  };

  return (
    <ScenePage scene="shop" title="Shop" note={`Du hast ${formatAmount(gameState.diamonds)} Diamanten`}>
      <Tabs value={activeTab} onValueChange={setActiveTab} className="gap-4">
        <TabsList className="segments">
          <TabsTrigger value="coins">Coins</TabsTrigger>
          <TabsTrigger value="diamonds">Diamanten</TabsTrigger>
          <TabsTrigger value="special">Angebote</TabsTrigger>
        </TabsList>

        <TabsContent value="coins">
          <div className="shop-grid">
            {COIN_PACKS.map((item, index) => (
              <ShopItemCard
                key={item.id}
                item={item}
                size={PILE_SIZES[index] ?? 1}
                goods="coins"
                affordable={gameState.diamonds >= item.price}
                onPurchase={handlePurchase}
              />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="diamonds">
          <section className="panel mb-4 px-4 py-3">
            <h2 className="text-xl">So verdienst du Diamanten</h2>
            <dl className="mt-1 divide-y divide-border">
              {DIAMOND_SOURCES.map(([source, amount]) => (
                <div key={source} className="flex items-center justify-between gap-3 py-2">
                  <dt>{source}</dt>
                  <dd className="flex items-center gap-1.5 font-display text-xl leading-none font-bold">
                    <AssetImage src={CURRENCY_ICON_ASSETS.diamonds} alt="" className="size-5 object-contain" />
                    {amount}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
          <div className="shop-grid">
            {DIAMOND_PACKS.map((item, index) => (
              <ShopItemCard
                key={item.id}
                item={item}
                size={PILE_SIZES[index] ?? 1}
                goods="diamonds"
                affordable
                onPurchase={handlePurchase}
              />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="special">
          <div className="grid justify-items-center gap-4">
            <div className="w-full max-w-sm">
              <ShopItemCard item={STARTER_PACK} size={9} goods="coins" affordable onPurchase={handlePurchase} />
            </div>
            <p className="text-center text-muted-foreground">Bald gibt es hier mehr Angebote.</p>
          </div>
        </TabsContent>
      </Tabs>

      <GameDialog
        centered
        open={comingSoon}
        onOpenChange={setComingSoon}
        title="Bald verfügbar"
        description="Käufe mit echtem Geld gibt es noch nicht. Dir wurde nichts berechnet."
        actions={<GameButton onClick={() => setComingSoon(false)}>Verstanden</GameButton>}
      />
    </ScenePage>
  );
}
