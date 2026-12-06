import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Apartment = {
  id: number;
  name: string;
  city: string;
  location: string;
  description: string;
  images: string[];
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  type?: string;
  pricePerNight?: number;
  rooms?: number;
  beds?: number;
  forSale?: boolean;
};

type PriceRange = { start: string; end: string; price: number };

type Props = {
  role: string;
  isTurista: boolean;
  onOpenSidebar: () => void;
  onEditPrice?: () => void;
  filterType?: "rent" | "buy";
};

export default function Apartments({
  role,
  isTurista,
  onOpenSidebar,
  onEditPrice,
  filterType = "rent",
  selectedApartment, // dodaj ovo
  setSelectedApartment, // i ovo
}: any) {
  const [apartments, setApartments] = useState<Apartment[]>([
    {
      id: 1,
      name: "Apartman Zlatibor 1",
      city: "Zlatibor",
      location: "Zlatibor, Centar",
      description: "Lep apartman sa pogledom na planinu.",
      images: [],
      ownerName: "Petar",
      ownerEmail: "petar@mail.com",
      ownerPhone: "064111222",
      type: "Apartman",
      pricePerNight: 80,
      rooms: 2,
      beds: 4,
      forSale: false,
    },
    {
      id: 2,
      name: "Apartman Zlatibor 2",
      city: "Zlatibor",
      location: "Zlatibor",
      description: "Udoban studio.",
      images: [],
      ownerName: "",
      ownerEmail: "",
      ownerPhone: "",
      type: "Studio",
      pricePerNight: 50,
      rooms: 1,
      beds: 2,
      forSale: false,
    },
    {
      id: 3,
      name: "Apartman Beograd 1",
      city: "Beograd",
      location: "Beograd",
      description: "Moderan apartman.",
      images: [],
      ownerName: "",
      ownerEmail: "",
      ownerPhone: "",
      type: "Apartman",
      pricePerNight: 90,
      rooms: 2,
      beds: 3,
      forSale: false,
    },
    {
      id: 4,
      name: "Studio Novi Sad",
      city: "Novi Sad",
      location: "Novi Sad",
      description: "Kompaktan studio.",
      images: [],
      ownerName: "",
      ownerEmail: "",
      ownerPhone: "",
      type: "Studio",
      pricePerNight: 45,
      rooms: 1,
      beds: 1,
      forSale: false,
    },
    {
      id: 5,
      name: "Kuća Zlatibor",
      city: "Zlatibor",
      location: "Zlatibor",
      description: "Kuća za prodaju.",
      images: [],
      ownerName: "",
      ownerEmail: "",
      ownerPhone: "",
      type: "Kuća",
      pricePerNight: 0,
      forSale: true,
    },
  ]);

  const [showDetails, setShowDetails] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [showAddApartment, setShowAddApartment] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [apartmentToDelete, setApartmentToDelete] = useState<Apartment | null>(
    null
  );
  const [rightSidebarOpen, setRightSidebarOpen] = useState(false);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [guestName, setGuestName] = useState("");

  const insets = useSafeAreaInsets();
  const calculateNights = (from: string, to: string) => {
    if (!from || !to) return 0;
    const d1 = parseDate(from);
    const d2 = parseDate(to);
    const diff = Math.ceil(
      (d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)
    );
    return diff > 0 ? diff : 0;
  };
  const [showAddGuest, setShowAddGuest] = useState(false);
  const [showEditPrice, setShowEditPrice] = useState(false);
  const [checkInDate, setCheckInDate] = useState("");
  const [checkOutDate, setCheckOutDate] = useState("");
  const [priceStartDate, setPriceStartDate] = useState("");
  const [priceEndDate, setPriceEndDate] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [selectingDate, setSelectingDate] = useState<
    | "checkin"
    | "checkout"
    | "priceStart"
    | "priceEnd"
    | "filterFrom"
    | "filterTo"
    | null
  >(null);
  const [bookedRanges, setBookedRanges] = useState<
    { start: string; end: string }[]
  >([]);
  const [priceRanges, setPriceRanges] = useState<PriceRange[]>([]);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [pickerCurrentDate, setPickerCurrentDate] = useState(new Date());
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [pickerYear, setPickerYear] = useState(currentDate.getFullYear());
  const isRadnik = role === "Radnik";
  const [showFilters, setShowFilters] = useState(false);
  const [rentOrBuy, setRentOrBuy] = useState<"rent" | "buy">("rent");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");
  const [filterPropertyType, setFilterPropertyType] = useState("Sve");
  const [filterPrice, setFilterPrice] = useState(200);
  const [filterRooms, setFilterRooms] = useState("");
  const [filterBeds, setFilterBeds] = useState("");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [sortOrder, setSortOrder] = useState<"az" | "za">("az");

  const [aptName, setAptName] = useState("");
  const [aptImages, setAptImages] = useState<string[]>([]);
  const [aptLocation, setAptLocation] = useState("");
  const [aptDescription, setAptDescription] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");

  const topPadding = Platform.OS === "web" ? 10 : insets.top + 10;
  const selectApartment = (apt: any) => {
    setSelectedApartment(apt);
    setShowCalendar(true);
    setShowDetails(false);
  };

  const months = [
    "Januar",
    "Februar",
    "Mart",
    "April",
    "Maj",
    "Jun",
    "Jul",
    "Avgust",
    "Septembar",
    "Oktobar",
    "Novembar",
    "Decembar",
  ];

  const formatDate = (day: number, month: number, year: number) =>
    `${String(day).padStart(2, "0")}.${String(month + 1).padStart(2, "0")}.${year}`;

  const parseDate = (dateStr: string) => {
    const [d, m, y] = dateStr.split(".").map(Number);
    return new Date(y, m - 1, d);
  };

  const isDateSelectable = (day: number, month: number, year: number) => {
    const selected = new Date(year, month, day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    selected.setHours(0, 0, 0, 0);
    return selected >= today;
  };

  const isDateBooked = (day: number, month: number, year: number) => {
    const date = new Date(year, month, day);
    return bookedRanges.some(
      (r) => date >= parseDate(r.start) && date < parseDate(r.end)
    );
  };

  const getPriceForDate = (day: number, month: number, year: number) => {
    const date = new Date(year, month, day);
    const range = priceRanges.find(
      (r) => date >= parseDate(r.start) && date < parseDate(r.end)
    );
    return range ? range.price : 50;
  };

  const pickImages = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.8,
    });
    if (!result.canceled)
      setAptImages((prev) => [...prev, ...result.assets.map((a) => a.uri)]);
  };

  const extractCity = (location: string) => {
    const cities = [
      "Zlatibor",
      "Beograd",
      "Novi Sad",
      "Kragujevac",
      "Niš",
      "Subotica",
    ];
    return (
      cities.find((c) => location.toLowerCase().includes(c.toLowerCase())) ||
      location.split(",")[0].trim()
    );
  };

  const saveApartment = () => {
    if (!aptName || !aptLocation || !ownerName || !ownerEmail || !ownerPhone) {
      alert("Popuni sva polja");
      return;
    }
    setApartments((prev) => [
      ...prev,
      {
        id: Date.now(),
        name: aptName,
        city: extractCity(aptLocation),
        location: aptLocation,
        description: aptDescription || "Nema opisa.",
        images: aptImages,
        ownerName,
        ownerEmail,
        ownerPhone,
        forSale: rentOrBuy === "buy",
      },
    ]);
    setAptName("");
    setAptImages([]);
    setAptLocation("");
    setAptDescription("");
    setOwnerName("");
    setOwnerEmail("");
    setOwnerPhone("");
    setShowAddApartment(false);
    alert("Nekretnina dodata");
  };

  const deleteApartment = () => {
    if (!apartmentToDelete) return;
    setApartments((prev) => prev.filter((a) => a.id !== apartmentToDelete.id));
    setApartmentToDelete(null);
    setShowDeleteModal(false);
    alert("Nekretnina obrisana");
  };

  const saveGuest = () => {
    if (!checkInDate || !checkOutDate) {
      alert("Unesi datume");
      return;
    }
    setBookedRanges([
      ...bookedRanges,
      { start: checkInDate, end: checkOutDate },
    ]);
    setCheckInDate("");
    setCheckOutDate("");
    setGuestName(""); // ← dodaj ovo
    setShowAddGuest(false);
    setSelectingDate(null);
    console.log("Gost sačuvan");
  };

  const savePrice = () => {
    if (!priceStartDate || !priceEndDate || !newPrice) {
      alert("Popuni polja");
      return;
    }
    setPriceRanges([
      ...priceRanges,
      { start: priceStartDate, end: priceEndDate, price: Number(newPrice) },
    ]);
    setPriceStartDate("");
    setPriceEndDate("");
    setNewPrice("");
    setShowEditPrice(false);
    setSelectingDate(null);
    alert("Cena sačuvana");
  };

  const selectDateFromPicker = (day: number, month: number, year: number) => {
    if (!isDateSelectable(day, month, year)) return;
    const f = formatDate(day, month, year);
    if (selectingDate === "checkin") setCheckInDate(f);
    else if (selectingDate === "checkout") setCheckOutDate(f);
    else if (selectingDate === "priceStart") setPriceStartDate(f);
    else if (selectingDate === "priceEnd") setPriceEndDate(f);
    else if (selectingDate === "filterFrom") setFilterDateFrom(f);
    else if (selectingDate === "filterTo") setFilterDateTo(f);
    setShowDatePicker(false);
    setSelectingDate(null);
  };

  const renderMiniCalendar = () => {
    const year = pickerCurrentDate.getFullYear();
    const month = pickerCurrentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = lastDay.getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();
    const days = [];

    for (let i = startOffset - 1; i >= 0; i--)
      days.push(
        <View key={`p${i}`} style={[styles.miniDay, styles.dayOther]}>
          <Text style={styles.miniDayTextOther}>{prevMonthDays - i}</Text>
        </View>
      );

    for (let day = 1; day <= daysInMonth; day++) {
      const sel = isDateSelectable(day, month, year);
      days.push(
        <Pressable
          key={day}
          style={[
            styles.miniDay,
            sel ? styles.miniDayFree : styles.miniDayDisabled,
          ]}
          onPress={() => selectDateFromPicker(day, month, year)}
        >
          <Text style={styles.miniDayText}>{day}</Text>
        </Pressable>
      );
    }

    const total = Math.ceil((startOffset + daysInMonth) / 7) * 7;
    for (let i = 1; i <= total - (startOffset + daysInMonth); i++)
      days.push(
        <View key={`n${i}`} style={[styles.miniDay, styles.dayOther]}>
          <Text style={styles.miniDayTextOther}>{i}</Text>
        </View>
      );

    return days;
  };

  const renderCalendarDays = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = lastDay.getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();
    const days = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      days.push(
        <View key={`p${i}`} style={[styles.day, styles.dayOther]}>
          <Text style={styles.dayTextOther}>{prevMonthDays - i}</Text>
        </View>
      );
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const booked = isDateBooked(day, month, year);
      const price = getPriceForDate(day, month, year);
      days.push(
        <View
          key={day}
          style={[styles.day, booked ? styles.dayBooked : styles.dayFree]}
        >
          <Text style={styles.dayText}>{day}</Text>
          {!booked && <Text style={styles.priceText}>{price}€</Text>}
        </View>
      );
    }

    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
    for (let i = 1; i <= totalCells - (startOffset + daysInMonth); i++) {
      days.push(
        <View key={`n${i}`} style={[styles.day, styles.dayOther]}>
          <Text style={styles.dayTextOther}>{i}</Text>
        </View>
      );
    }

    return days;
  };

  const sortedCities = [...new Set(apartments.map((a) => a.city))].sort(
    (a, b) => (sortOrder === "az" ? a.localeCompare(b) : b.localeCompare(a))
  );
  useEffect(() => {
    if (selectedApartment) {
      setShowCalendar(true);
      setShowDetails(false);
    }
  }, [selectedApartment]);
  return (
    <View style={{ flex: 1, flexDirection: "row", paddingTop: insets.top }}>
      <View style={{ flex: 1 }}>
        {showAddApartment && !isTurista ? (
          <ScrollView style={{ flex: 1, padding: 16 }}>
            <View style={styles.formHeader}>
              <Text style={styles.formTitle}>Dodaj nekretninu</Text>
              <Pressable onPress={() => setShowAddApartment(false)}>
                <Text style={styles.closeForm}>✕</Text>
              </Pressable>
            </View>
            <Text style={styles.formLabel}>Ime nekretnine *</Text>
            <TextInput
              style={styles.formInput}
              value={aptName}
              onChangeText={setAptName}
              placeholder="npr. Apartman Zlatibor"
            />
            <Text style={styles.formLabel}>Slike</Text>
            <Pressable style={styles.imageButton} onPress={pickImages}>
              <Text style={styles.imageButtonText}>+ Dodaj slike</Text>
            </Pressable>
            {aptImages.length > 0 && (
              <ScrollView horizontal style={{ marginTop: 12 }}>
                {aptImages.map((uri, i) => (
                  <Image key={i} source={{ uri }} style={styles.previewImage} />
                ))}
              </ScrollView>
            )}
            <Text style={styles.formLabel}>Lokacija (grad) *</Text>
            <TextInput
              style={styles.formInput}
              value={aptLocation}
              onChangeText={setAptLocation}
              placeholder="npr. Zlatibor"
            />
            <Text style={styles.formLabel}>Opis</Text>
            <TextInput
              style={[
                styles.formInput,
                { height: 100, textAlignVertical: "top" },
              ]}
              value={aptDescription}
              onChangeText={setAptDescription}
              placeholder="Opis..."
              multiline
            />
            <Text style={styles.formLabel}>Ime vlasnika *</Text>
            <TextInput
              style={styles.formInput}
              value={ownerName}
              onChangeText={setOwnerName}
              placeholder="Ime Prezime"
            />
            <Text style={styles.formLabel}>Email *</Text>
            <TextInput
              style={styles.formInput}
              value={ownerEmail}
              onChangeText={setOwnerEmail}
              placeholder="email@example.com"
              keyboardType="email-address"
            />
            <Text style={styles.formLabel}>Telefon *</Text>
            <TextInput
              style={styles.formInput}
              value={ownerPhone}
              onChangeText={setOwnerPhone}
              placeholder="+381..."
              keyboardType="phone-pad"
            />
            <Pressable style={styles.saveGuestButton} onPress={saveApartment}>
              <Text style={styles.saveGuestText}>Sačuvaj</Text>
            </Pressable>
          </ScrollView>
        ) : showDetails && selectedApartment ? (
          <ScrollView style={{ flex: 1 }}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "flex-end",
                paddingTop: 50,
                paddingRight: 16,
              }}
            >
              <Pressable onPress={() => setShowDetails(false)}>
                <Text style={{ color: "#007bff", fontSize: 16 }}>← Nazad</Text>
              </Pressable>
            </View>

            <Text style={styles.detailsTitle}>{selectedApartment.name}</Text>
            <View style={styles.imagePlaceholder}>
              <Text style={{ color: "#888" }}>Slike</Text>
            </View>
            <View style={styles.detailsSection}>
              <Text style={styles.detailsLabel}>Lokacija</Text>
              <Text style={styles.detailsValue}>
                {selectedApartment.location}
              </Text>
              <View style={styles.mapPlaceholder}>
                <Text>Mapa</Text>
              </View>
            </View>
            <View style={styles.detailsSection}>
              <Text style={styles.detailsLabel}>Opis</Text>
              <Text style={styles.detailsValue}>
                {selectedApartment.description}
              </Text>
            </View>
            <View style={styles.detailsSection}>
              <Text style={styles.detailsLabel}>Kontakt</Text>
              <Text>{selectedApartment.ownerName}</Text>
              <Text>{selectedApartment.ownerPhone}</Text>
              <Text>{selectedApartment.ownerEmail}</Text>
            </View>
          </ScrollView>
        ) : showCalendar && selectedApartment ? (
          <ScrollView style={{ flex: 1 }}>
            {/* Header red: hamburger prostor + Nazad */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "flex-end",
                alignItems: "center",
                paddingTop: 8,
                paddingRight: 16,
                height: 50,
              }}
            >
              <Pressable onPress={() => setShowCalendar(false)}>
                <Text style={{ color: "#007bff", fontSize: 16 }}>← Nazad</Text>
              </Pressable>
            </View>

            {/* Naslov ispod */}
            <Text style={[styles.cityTitle, { paddingLeft: 16, marginTop: 4 }]}>
              Kalendar - {selectedApartment.name}
            </Text>
            <View style={styles.calendarCard}>
              <View style={styles.monthNav}>
                <Pressable
                  onPress={() =>
                    setCurrentDate(
                      new Date(
                        currentDate.getFullYear(),
                        currentDate.getMonth() - 1,
                        1
                      )
                    )
                  }
                >
                  <Text style={styles.navArrow}>←</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setPickerYear(currentDate.getFullYear());
                    setShowMonthPicker(!showMonthPicker);
                  }}
                >
                  <Text style={styles.monthTitle}>
                    {currentDate.toLocaleString("sr-RS", {
                      month: "long",
                      year: "numeric",
                    })}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    setCurrentDate(
                      new Date(
                        currentDate.getFullYear(),
                        currentDate.getMonth() + 1,
                        1
                      )
                    )
                  }
                >
                  <Text style={styles.navArrow}>→</Text>
                </Pressable>
              </View>
              {showMonthPicker && (
                <View style={styles.monthPicker}>
                  <View style={styles.yearNav}>
                    <Pressable onPress={() => setPickerYear(pickerYear - 1)}>
                      <Text style={styles.yearArrow}>‹</Text>
                    </Pressable>
                    <Text style={styles.yearText}>{pickerYear}</Text>
                    <Pressable onPress={() => setPickerYear(pickerYear + 1)}>
                      <Text style={styles.yearArrow}>›</Text>
                    </Pressable>
                  </View>
                  <View style={styles.monthsGrid}>
                    {months.map((m, i) => (
                      <Pressable
                        key={m}
                        style={[
                          styles.monthItem,
                          currentDate.getMonth() === i &&
                            styles.monthItemActive,
                        ]}
                        onPress={() => {
                          setCurrentDate(new Date(pickerYear, i, 1));
                          setShowMonthPicker(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.monthOption,
                            currentDate.getMonth() === i &&
                              styles.monthOptionActive,
                          ]}
                        >
                          {m}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
              <View style={styles.calendar}>
                {["Pon", "Uto", "Sre", "Čet", "Pet", "Sub", "Ned"].map((d) => (
                  <Text key={d} style={styles.dayHeader}>
                    {d}
                  </Text>
                ))}
                {renderCalendarDays()}
              </View>
            </View>
            {role !== "Radnik" && (
              <View
                style={{
                  alignItems: "center",
                  marginTop: 20,
                  marginBottom: 40,
                }}
              >
                <Pressable
                  style={styles.editButton}
                  onPress={() => setShowEditPrice(true)}
                >
                  <Text style={styles.editButtonText}>Izmeni cene</Text>
                </Pressable>
                <Pressable
                  style={styles.addGuestButton}
                  onPress={() => setShowAddGuest(true)}
                >
                  <Text style={styles.addGuestText}>+ Dodaj gosta</Text>
                </Pressable>
              </View>
            )}
            {}
          </ScrollView>
        ) : (
          <View style={{ flex: 1 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingTop: 12,
                paddingHorizontal: 16,
              }}
            >
              {/* Nema spacer View */}

              <TextInput
                style={[
                  styles.searchInput,
                  {
                    flex: 1,
                    marginLeft: 56, // prostor za hamburger
                    marginRight: 8,
                  },
                ]}
                placeholder="Pretraži nekretnine..."
              />

              <Pressable
                style={styles.sortButton}
                onPress={() => setSortMenuOpen(!sortMenuOpen)}
              >
                <Text style={styles.sortText}>⇅</Text>
              </Pressable>
            </View>

            {sortMenuOpen && (
              <View style={styles.sortMenu}>
                <Pressable
                  onPress={() => {
                    setSortOrder("az");
                    setSortMenuOpen(false);
                  }}
                >
                  <Text
                    style={[
                      styles.sortOption,
                      sortOrder === "az" && styles.sortOptionActive,
                    ]}
                  >
                    A → Z
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setSortOrder("za");
                    setSortMenuOpen(false);
                  }}
                >
                  <Text
                    style={[
                      styles.sortOption,
                      sortOrder === "za" && styles.sortOptionActive,
                    ]}
                  >
                    Z → A
                  </Text>
                </Pressable>
              </View>
            )}

            <View style={styles.rentBuyRow}>
              <Pressable
                style={[
                  styles.rentBuyBtn,
                  rentOrBuy === "rent" && styles.rentBuyActive,
                ]}
                onPress={() => setRentOrBuy("rent")}
              >
                <Text
                  style={[
                    styles.rentBuyText,
                    rentOrBuy === "rent" && styles.rentBuyTextActive,
                  ]}
                >
                  Izdavanje
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.rentBuyBtn,
                  rentOrBuy === "buy" && styles.rentBuyActive,
                ]}
                onPress={() => setRentOrBuy("buy")}
              >
                <Text
                  style={[
                    styles.rentBuyText,
                    rentOrBuy === "buy" && styles.rentBuyTextActive,
                  ]}
                >
                  Prodaja
                </Text>
              </Pressable>
            </View>

            {showFilters && (
              <View style={styles.filtersBox}>
                <Text style={styles.filterTitle}>Filteri</Text>
                <View style={styles.filterRow}>
                  <Pressable
                    style={styles.dateBtn}
                    onPress={() => {
                      setSelectingDate("filterFrom");
                      setShowDatePicker(true);
                    }}
                  >
                    <Text style={styles.dateBtnText}>
                      {filterDateFrom || "Datum od"}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={styles.dateBtn}
                    onPress={() => {
                      setSelectingDate("filterTo");
                      setShowDatePicker(true);
                    }}
                  >
                    <Text style={styles.dateBtnText}>
                      {filterDateTo || "Datum do"}
                    </Text>
                  </Pressable>
                </View>
                <Text style={styles.filterLabel}>Tip</Text>
                <View style={styles.propertyTypes}>
                  {["Sve", "Apartman", "Studio", "Kuća"].map((t) => (
                    <Pressable
                      key={t}
                      style={[
                        styles.propBtn,
                        filterPropertyType === t && styles.propBtnActive,
                      ]}
                      onPress={() => setFilterPropertyType(t)}
                    >
                      <Text
                        style={[
                          styles.propText,
                          filterPropertyType === t && styles.propTextActive,
                        ]}
                      >
                        {t}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.filterLabel}>Cena do: {filterPrice}€</Text>
                <View style={styles.sliderButtons}>
                  <Pressable
                    style={styles.sliderBtn}
                    onPress={() =>
                      setFilterPrice(Math.max(0, filterPrice - 10))
                    }
                  >
                    <Text style={styles.sliderBtnText}>−</Text>
                  </Pressable>
                  <Pressable
                    style={styles.sliderBtn}
                    onPress={() =>
                      setFilterPrice(Math.min(500, filterPrice + 10))
                    }
                  >
                    <Text style={styles.sliderBtnText}>+</Text>
                  </Pressable>
                </View>
                <View style={styles.filterRow}>
                  <TextInput
                    style={styles.filterInput}
                    placeholder="Broj soba"
                    value={filterRooms}
                    onChangeText={setFilterRooms}
                    keyboardType="numeric"
                  />
                  <TextInput
                    style={styles.filterInput}
                    placeholder="Broj kreveta"
                    value={filterBeds}
                    onChangeText={setFilterBeds}
                    keyboardType="numeric"
                  />
                </View>
                <Pressable
                  style={styles.applyFilterBtn}
                  onPress={() => setShowFilters(false)}
                >
                  <Text style={styles.applyFilterText}>Primeni</Text>
                </Pressable>
              </View>
            )}

            <ScrollView
              style={{ flex: 1, marginTop: 10 }}
              contentContainerStyle={{ paddingBottom: 100 }}
            >
              {sortedCities.map((city) => {
                const cityApartments = apartments.filter(
                  (a) =>
                    a.city === city &&
                    (rentOrBuy === "rent" ? !a.forSale : a.forSale)
                );
                if (cityApartments.length === 0) return null;
                return (
                  <View key={city} style={{ marginBottom: 24 }}>
                    <Text style={styles.cityTitle}>{city}</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                    >
                      <View style={styles.cardsRow}>
                        {cityApartments
                          .sort((a, b) =>
                            sortOrder === "az"
                              ? a.name.localeCompare(b.name)
                              : b.name.localeCompare(a.name)
                          )
                          .map((apt) => (
                            <Pressable
                              key={apt.id}
                              style={styles.apartmentCard}
                              onPress={() => {
                                setSelectedApartment(apt);
                                if (Platform.OS !== "web") {
                                  setRightSidebarOpen(true);
                                }
                                if (isTurista) {
                                  setShowDetails(true);
                                  setShowCalendar(false);
                                } else {
                                  setShowCalendar(true);
                                  setShowDetails(false);
                                }
                              }}
                            >
                              <Text style={styles.cardName}>{apt.name}</Text>
                              {isTurista && apt.pricePerNight ? (
                                <Text style={styles.cardPrice}>
                                  {apt.pricePerNight}€ / noć
                                </Text>
                              ) : null}
                            </Pressable>
                          ))}
                      </View>
                    </ScrollView>
                  </View>
                );
              })}
            </ScrollView>

            {!isTurista && !isRadnik && (
              <View style={styles.buttonRow}>
                <Pressable
                  style={[styles.halfButton, styles.addBtn]}
                  onPress={() => setShowAddApartment(true)}
                >
                  <Text style={styles.addButtonText}>+ Dodaj nekretninu</Text>
                </Pressable>
                <Pressable
                  style={[styles.halfButton, styles.deleteBtn]}
                  onPress={() => setShowDeleteModal(true)}
                >
                  <Text style={styles.addButtonText}>Obriši nekretninu</Text>
                </Pressable>
              </View>
            )}
          </View>
        )}
        <Modal visible={showDatePicker} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.miniCalendarModal}>
              <View style={styles.miniMonthNav}>
                <Pressable
                  onPress={() =>
                    setPickerCurrentDate(
                      new Date(
                        pickerCurrentDate.getFullYear(),
                        pickerCurrentDate.getMonth() - 1,
                        1
                      )
                    )
                  }
                >
                  <Text style={styles.navArrow}>←</Text>
                </Pressable>
                <Text style={styles.miniMonthTitle}>
                  {pickerCurrentDate.toLocaleString("sr-RS", {
                    month: "long",
                    year: "numeric",
                  })}
                </Text>
                <Pressable
                  onPress={() =>
                    setPickerCurrentDate(
                      new Date(
                        pickerCurrentDate.getFullYear(),
                        pickerCurrentDate.getMonth() + 1,
                        1
                      )
                    )
                  }
                >
                  <Text style={styles.navArrow}>→</Text>
                </Pressable>
              </View>
              <View style={styles.miniCalendar}>
                {["P", "U", "S", "Č", "P", "S", "N"].map((d, i) => (
                  <Text key={i} style={styles.miniDayHeader}>
                    {d}
                  </Text>
                ))}
                {renderMiniCalendar()}
              </View>
              <Pressable
                style={styles.closeModalBtn}
                onPress={() => setShowDatePicker(false)}
              >
                <Text style={{ color: "#007bff" }}>Zatvori</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
        <Modal visible={showDeleteModal} transparent animationType="fade">
          <View style={styles.deleteOverlay}>
            <View style={styles.deleteModal}>
              <View style={styles.formHeader}>
                <Text style={styles.formTitle}>Obriši nekretninu</Text>
                <Pressable
                  onPress={() => {
                    setShowDeleteModal(false);
                    setApartmentToDelete(null);
                  }}
                >
                  <Text style={styles.closeForm}>✕</Text>
                </Pressable>
              </View>
              {apartmentToDelete ? (
                <View>
                  <Text
                    style={{
                      fontSize: 18,
                      fontWeight: "bold",
                      marginBottom: 12,
                    }}
                  >
                    {apartmentToDelete.name}
                  </Text>
                  <Text>Lokacija: {apartmentToDelete.location}</Text>
                  <Text>Vlasnik: {apartmentToDelete.ownerName || "-"}</Text>
                  <Text>Email: {apartmentToDelete.ownerEmail || "-"}</Text>
                  <Text>Telefon: {apartmentToDelete.ownerPhone || "-"}</Text>
                  <Text style={{ marginTop: 20, fontWeight: "600" }}>
                    Da li si siguran da želiš da obrišeš?
                  </Text>
                  <Pressable
                    style={[
                      styles.saveGuestButton,
                      { backgroundColor: "#dc3545" },
                    ]}
                    onPress={deleteApartment}
                  >
                    <Text style={styles.saveGuestText}>Obriši</Text>
                  </Pressable>
                </View>
              ) : (
                <ScrollView>
                  {apartments.map((apt) => (
                    <Pressable
                      key={apt.id}
                      style={styles.deleteItem}
                      onPress={() => setApartmentToDelete(apt)}
                    >
                      <Text style={{ fontWeight: "600" }}>{apt.name}</Text>
                      <Text style={{ color: "#666" }}>{apt.city}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>
        {/* Modal za izmenu cena */}
        {role !== "Radnik" && (
          <Modal
            visible={showEditPrice && !showDatePicker}
            transparent
            animationType="fade"
          >
            <View style={styles.modalOverlay}>
              <View style={styles.miniCalendarModal}>
                <Text style={styles.formTitle}>Izmeni cene</Text>

                {/* Datum od */}
                <Pressable
                  style={styles.formInput}
                  onPress={() => {
                    setSelectingDate("priceStart");
                    setShowDatePicker(true);
                  }}
                >
                  <Text style={{ color: priceStartDate ? "#000" : "#999" }}>
                    {priceStartDate || "Datum od (DD.MM.YYYY)"}
                  </Text>
                </Pressable>

                {/* Datum do */}
                <Pressable
                  style={styles.formInput}
                  onPress={() => {
                    setSelectingDate("priceEnd");
                    setShowDatePicker(true);
                  }}
                >
                  <Text style={{ color: priceEndDate ? "#000" : "#999" }}>
                    {priceEndDate || "Datum do (DD.MM.YYYY)"}
                  </Text>
                </Pressable>

                <TextInput
                  style={styles.formInput}
                  placeholder="Nova cena (€)"
                  value={newPrice}
                  onChangeText={setNewPrice}
                  keyboardType="numeric"
                />

                <Pressable style={styles.saveGuestButton} onPress={savePrice}>
                  <Text style={styles.saveGuestText}>Sačuvaj</Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.saveGuestButton,
                    { backgroundColor: "#666", marginTop: 8 },
                  ]}
                  onPress={() => setShowEditPrice(false)}
                >
                  <Text style={styles.saveGuestText}>Otkaži</Text>
                </Pressable>
              </View>
            </View>
          </Modal>
        )}
        {role !== "Radnik" && (
          <Modal
            visible={showAddGuest && !showDatePicker}
            transparent
            animationType="fade"
          >
            <View style={styles.modalOverlay}>
              <View style={styles.miniCalendarModal}>
                <Text style={styles.formTitle}>Dodaj gosta</Text>

                <TextInput
                  style={styles.formInput}
                  placeholder="Ime i prezime"
                  value={guestName}
                  onChangeText={setGuestName}
                />

                <Pressable
                  style={styles.formInput}
                  onPress={() => {
                    setSelectingDate("checkin");
                    setShowDatePicker(true);
                  }}
                >
                  <Text style={{ color: checkInDate ? "#000" : "#999" }}>
                    {checkInDate || "Datum dolaska"}
                  </Text>
                </Pressable>

                <Pressable
                  style={styles.formInput}
                  onPress={() => {
                    setSelectingDate("checkout");
                    setShowDatePicker(true);
                  }}
                >
                  <Text style={{ color: checkOutDate ? "#000" : "#999" }}>
                    {checkOutDate || "Datum odlaska"}
                  </Text>
                </Pressable>

                {checkInDate && checkOutDate ? (
                  <View style={{ marginVertical: 12, alignItems: "center" }}>
                    <Text style={{ fontWeight: "600" }}>
                      Noćenja: {calculateNights(checkInDate, checkOutDate)}
                    </Text>
                    <Text
                      style={{
                        fontWeight: "600",
                        color: "#28a745",
                        marginTop: 4,
                      }}
                    >
                      Ukupno: {calculateNights(checkInDate, checkOutDate) * 50}€
                    </Text>
                  </View>
                ) : null}

                <Pressable style={styles.saveGuestButton} onPress={saveGuest}>
                  <Text style={styles.saveGuestText}>Sačuvaj</Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.saveGuestButton,
                    { backgroundColor: "#666", marginTop: 8 },
                  ]}
                  onPress={() => setShowAddGuest(false)}
                >
                  <Text style={styles.saveGuestText}>Otkaži</Text>
                </Pressable>
              </View>
            </View>
          </Modal>
        )}
      </View>
      {(role === "Vlasnik" || role === "Radnik") &&
        Platform.OS === "web" &&
        !showAddApartment &&
        !showDetails && (
          <View style={[styles.rightSidebar, { paddingTop: insets.top + 10 }]}>
            <View>
              {selectedApartment ? (
                <>
                  <Text style={styles.rightTitle}>
                    {selectedApartment.name}
                  </Text>
                  <Text style={styles.label}>Lokacija</Text>
                  <Text style={styles.value}>{selectedApartment.location}</Text>
                  <View style={styles.mapPlaceholder}>
                    <Text>Mapa</Text>
                  </View>
                  <Text style={styles.label}>Opis</Text>
                  <Text style={styles.value}>
                    {selectedApartment.description}
                  </Text>
                </>
              ) : (
                <Text
                  style={{
                    color: "#888",
                    textAlign: "center",
                    marginTop: 40,
                  }}
                >
                  Izaberi nekretninu
                </Text>
              )}
            </View>
            {selectedApartment && (
              <Pressable
                style={styles.detailsButton}
                onPress={() => {
                  setShowDetails(true);
                  setShowCalendar(false);
                }}
              >
                <Text style={styles.detailsButtonText}>Pogledaj detalje</Text>
              </Pressable>
            )}
          </View>
        )}
    </View>
  );
}

const styles = StyleSheet.create({
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    zIndex: 100,
    paddingHorizontal: 16,
    paddingTop: 10,
    marginLeft: 40,
  },
  searchInput: {
    flex: 1,
    backgroundColor: "white",
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ddd",
    fontSize: 16,
  },
  filterBtn: {
    backgroundColor: "#6c757d",
    padding: 12,
    borderRadius: 8,
    width: 48,
    alignItems: "center",
  },
  filterBtnText: {
    color: "white",
    fontSize: 18,
    fontWeight: "bold",
  },
  sortButton: {
    backgroundColor: "#007bff",
    padding: 12,
    borderRadius: 8,
    width: 48,
    alignItems: "center",
  },
  sortText: {
    color: "white",
    fontSize: 18,
    fontWeight: "bold",
  },
  sortMenu: {
    position: "absolute",
    top: 52,
    right: 16,
    backgroundColor: "white",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    zIndex: 9999,
    elevation: 50,
    minWidth: 140,
  },
  sortOption: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    fontSize: 15,
  },
  sortOptionActive: {
    backgroundColor: "#f0f7ff",
    fontWeight: "600",
  },
  rentBuyRow: {
    flexDirection: "row",
    marginTop: 12,
    marginHorizontal: 16,
    backgroundColor: "#e9ecef",
    borderRadius: 10,
    padding: 4,
  },
  rentBuyBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 8,
  },
  rentBuyActive: {
    backgroundColor: "#007bff",
  },
  rentBuyText: {
    fontWeight: "600",
    color: "#555",
  },
  rentBuyTextActive: {
    color: "white",
  },
  filtersBox: {
    backgroundColor: "white",
    marginHorizontal: 16,
    marginTop: 12,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ddd",
  },
  filterTitle: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 12,
  },
  filterRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 10,
  },
  filterInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 10,
    fontSize: 14,
  },
  filterLabel: {
    fontWeight: "600",
    marginTop: 8,
    marginBottom: 6,
  },
  dateBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 12,
    alignItems: "center",
  },
  dateBtnText: {
    fontSize: 14,
    color: "#333",
  },
  propertyTypes: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  propBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#f0f0f0",
  },
  propBtnActive: {
    backgroundColor: "#007bff",
  },
  propText: {
    fontSize: 14,
  },
  propTextActive: {
    color: "white",
    fontWeight: "600",
  },
  sliderButtons: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 20,
    marginBottom: 8,
  },
  sliderBtn: {
    backgroundColor: "#f0f0f0",
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  sliderBtnText: {
    fontSize: 20,
    fontWeight: "bold",
  },
  applyFilterBtn: {
    backgroundColor: "#28a745",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 8,
  },
  applyFilterText: {
    color: "white",
    fontWeight: "bold",
  },
  cityTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 12,
    paddingLeft: 16,
  },
  cardsRow: {
    flexDirection: "row",
    gap: 12,
    paddingLeft: 16,
    paddingRight: 16,
  },
  apartmentCard: {
    width: 180,
    height: 120,
    backgroundColor: "white",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ddd",
    justifyContent: "center",
    alignItems: "center",
    padding: 10,
  },
  cardName: {
    fontWeight: "600",
    textAlign: "center",
  },
  cardPrice: {
    fontSize: 13,
    color: "#28a745",
    marginTop: 4,
    fontWeight: "600",
  },
  buttonRow: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    backgroundColor: "#f5f5f5",
    borderTopWidth: 1,
    borderTopColor: "#ddd",
  },
  halfButton: {
    flex: 1,
    padding: 14,
    borderRadius: 8,
    alignItems: "center",
  },
  addBtn: {
    backgroundColor: "#28a745",
  },
  deleteBtn: {
    backgroundColor: "#dc3545",
  },
  addButtonText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 15,
  },
  detailsTitle: {
    fontSize: 24,
    fontWeight: "bold",
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  imagePlaceholder: {
    height: 220,
    backgroundColor: "#e0e0e0",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  detailsSection: {
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  detailsLabel: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 6,
    color: "#333",
  },
  detailsValue: {
    fontSize: 15,
    color: "#555",
    lineHeight: 22,
  },
  calendarCard: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    alignItems: "center",
    marginHorizontal: 16,
    position: "relative",
  },
  monthNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    maxWidth: 380,
    marginBottom: 16,
  },
  monthTitle: {
    fontSize: 18,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  navArrow: {
    fontSize: 24,
    paddingHorizontal: 16,
    color: "#007bff",
  },
  monthPicker: {
    position: "absolute",
    top: 50,
    left: "50%",
    transform: [{ translateX: -100 }],
    backgroundColor: "white",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ddd",
    zIndex: 100,
    padding: 12,
    width: 200,
  },
  yearNav: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  yearArrow: {
    fontSize: 20,
    color: "#007bff",
    padding: 8,
  },
  yearText: {
    fontSize: 16,
    fontWeight: "600",
  },
  monthsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  monthItem: {
    width: "33.33%",
    padding: 8,
    alignItems: "center",
  },
  monthItemActive: {
    backgroundColor: "#007bff",
    borderRadius: 8,
  },
  monthOption: {
    fontSize: 14,
  },
  monthOptionActive: {
    color: "white",
    fontWeight: "600",
  },
  calendar: {
    flexDirection: "row",
    flexWrap: "wrap",
    width: "100%",
    maxWidth: 380,
    alignSelf: "center",
    marginTop: 10,
  },
  dayHeader: {
    width: "14.28%",
    textAlign: "center",
    fontWeight: "600",
    marginBottom: 8,
    fontSize: 14,
  },
  day: {
    width: "14.28%",
    aspectRatio: 0.85,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 6,
    paddingVertical: 4,
  },
  dayFree: {
    backgroundColor: "#4CAF50",
  },
  dayBooked: {
    backgroundColor: "#e53935",
  },
  dayOther: {
    backgroundColor: "#e0e0e0",
  },
  dayText: {
    color: "white",
    fontWeight: "600",
    fontSize: 16,
  },
  dayTextOther: {
    color: "#999",
    fontWeight: "600",
    fontSize: 16,
  },
  priceText: {
    color: "white",
    fontSize: 11,
    marginTop: 2,
    opacity: 0.9,
  },
  editButton: {
    backgroundColor: "#6c757d",
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 8,
    marginTop: 16,
  },
  editButtonText: {
    color: "white",
    fontWeight: "600",
    fontSize: 15,
  },
  addGuestButton: {
    backgroundColor: "#007bff",
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 8,
    marginTop: 12,
  },
  addGuestText: {
    color: "white",
    fontWeight: "600",
    fontSize: 16,
  },
  formHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: "bold",
  },
  closeForm: {
    fontSize: 20,
    color: "#666",
    padding: 4,
  },
  formLabel: {
    fontWeight: "600",
    marginTop: 12,
    marginBottom: 6,
    color: "#333",
  },
  formInput: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
  },
  imageButton: {
    backgroundColor: "#007bff",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 8,
  },
  imageButtonText: {
    color: "white",
    fontWeight: "600",
  },
  previewImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginRight: 8,
  },
  saveGuestButton: {
    backgroundColor: "#28a745",
    padding: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 16,
  },
  saveGuestText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  miniCalendarModal: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 20,
    width: 320,
    maxWidth: "90%",
  },
  miniMonthNav: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  miniMonthTitle: {
    fontSize: 16,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  miniCalendar: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  miniDayHeader: {
    width: "14.28%",
    textAlign: "center",
    fontWeight: "600",
    fontSize: 12,
    marginBottom: 8,
  },
  miniDay: {
    width: "14.28%",
    aspectRatio: 1,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  miniDayFree: {
    backgroundColor: "#4CAF50",
  },
  miniDayDisabled: {
    backgroundColor: "#f0f0f0",
  },
  miniDayText: {
    color: "white",
    fontWeight: "600",
  },
  miniDayTextOther: {
    color: "#999",
  },
  closeModalBtn: {
    marginTop: 16,
    alignItems: "center",
    padding: 10,
  },
  deleteOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  deleteModal: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 20,
    width: "90%",
    maxWidth: 400,
    maxHeight: "80%",
  },
  deleteItem: {
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  rightSidebar: {
    width: 320,
    backgroundColor: "white",
    borderLeftWidth: 1,
    borderLeftColor: "#ddd",
    padding: 16,
    justifyContent: "space-between",
  },
  closeRight: {
    alignSelf: "flex-end",
    padding: 8,
    backgroundColor: "#eee",
    borderRadius: 20,
  },
  rightTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 16,
  },
  label: {
    fontWeight: "600",
    marginTop: 12,
    color: "#555",
  },
  value: {
    fontSize: 16,
    marginTop: 4,
  },
  mapPlaceholder: {
    height: 150,
    backgroundColor: "#e0e0e0",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
  },
  detailsButton: {
    backgroundColor: "#007bff",
    padding: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 20,
  },
  detailsButtonText: {
    color: "white",
    fontWeight: "bold",
  },
  inlineHamburger: {
    backgroundColor: "#1a1a1a",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    marginRight: 8,
  },
  hamburgerText: {
    color: "white",
    fontSize: 20,
  },
});
