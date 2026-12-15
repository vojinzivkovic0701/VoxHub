import { Pressable, ScrollView, StyleSheet, Text } from "react-native";

type Props = {
  apartments: any[];
  favorites: number[];
  onSelect: (apt: any) => void;
};

export default function Favorites({ apartments, favorites, onSelect }: Props) {
  const favoriteApartments = apartments.filter((apt) =>
    favorites.includes(apt.id)
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#f5f5f5" }}>
      {favoriteApartments.length === 0 ? (
        <Text style={styles.empty}>Nema sačuvanih nekretnina</Text>
      ) : (
        favoriteApartments.map((apt) => (
          <Pressable
            key={apt.id}
            style={styles.card}
            onPress={() => onSelect(apt)}
          >
            <Text style={styles.name}>{apt.name}</Text>
            <Text style={styles.city}>{apt.city}</Text>
            {apt.pricePerNight ? (
              <Text style={styles.price}>{apt.pricePerNight}€ / noć</Text>
            ) : null}
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 24,
    fontWeight: "bold",
    padding: 16,
  },
  empty: {
    textAlign: "center",
    color: "#888",
    marginTop: 40,
    fontSize: 16,
  },
  card: {
    backgroundColor: "white",
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ddd",
  },
  name: {
    fontSize: 18,
    fontWeight: "600",
  },
  city: {
    color: "#666",
    marginTop: 4,
  },
  price: {
    color: "#28a745",
    fontWeight: "600",
    marginTop: 6,
  },
});
