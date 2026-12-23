import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";
import {
  Alert,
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
import { io } from "socket.io-client";
import ApartmentDetails from "./apartmentDetails";
const socket = io("https://voxhub.onrender.com");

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
  favorites: number[];
  setFavorites: React.Dispatch<React.SetStateAction<number[]>>;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  userId?: number | string | null; // ← dodaj ovo
};

export default function Apartments({
  role,
  isTurista,
  onOpenSidebar,
  onEditPrice,
  filterType = "rent",
  selectedApartment,
  setSelectedApartment,
  favorites,
  setFavorites,
  apartments,
  setApartments,
  sidebarOpen,
  setSidebarOpen,
  userId,
  onApartmentSelected,
}: any) {
  const [showDetails, setShowDetails] = useState(false);
  const [formSpecialRanges, setFormSpecialRanges] = useState<
    { from: string; to: string; price: string }[]
  >([{ from: "", to: "", price: "" }]);
  const [yearlyPrices, setYearlyPrices] = useState<Record<number, number>>({});
  const [showCalendar, setShowCalendar] = useState(false);
  const [showAddApartment, setShowAddApartment] = useState(false);
  const [guestPhone, setGuestPhone] = useState("");
  const [guestCount, setGuestCount] = useState("1");
  const [selectedGuest, setSelectedGuest] = useState<any>(null);
  const [showGuestDetails, setShowGuestDetails] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [workerEmail, setWorkerEmail] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);

  useEffect(() => {
    const handleCreated = (apt: any) => {
      setApartments((prev: any[]) => [apt, ...prev]);
    };

    const handleDeleted = (data: { id: string }) => {
      setApartments((prev: any[]) => prev.filter((a) => a.id !== data.id));
    };

    const handleAccessGranted = (data: {
      apartmentId: string;
      userId: string;
    }) => {
      // Osveži listu ako je trenutni korisnik
      if (String(data.userId) === String(userId)) {
        // Ponovo učitaj apartmane
        fetch("https://voxhub.onrender.com/apartments")
          .then((r) => r.json())
          .then(setApartments)
          .catch(console.error);
      }
    };

    socket.on("apartment-created", handleCreated);
    socket.on("apartment-deleted", handleDeleted);
    socket.on("apartment-access-granted", handleAccessGranted);

    return () => {
      socket.off("apartment-created", handleCreated);
      socket.off("apartment-deleted", handleDeleted);
      socket.off("apartment-access-granted", handleAccessGranted);
    };
  }, [userId]);

  useEffect(() => {
    if (selectedApartment && !isTurista) {
      if (selectedApartment.for_sale || selectedApartment.forSale) {
        // Prodaja → odmah detalji
        setShowDetails(true);
        setShowCalendar(false);
      } else {
        // Izdavanje → kalendar
        setShowCalendar(true);
        setShowDetails(false);
      }

      // Učitaj price_rules
      if (selectedApartment.price_rules) {
        const rules = selectedApartment.price_rules;
        if (rules.basePrice) setBasePrice(String(rules.basePrice));
        if (rules.monthlyPrices) setYearlyPrices(rules.monthlyPrices);
        if (rules.specialRanges) {
          setSpecialRanges(rules.specialRanges); // za kalendar
        }
      }
    }
  }, [selectedApartment]);
  const deleteApartment = async () => {
    if (!apartmentToDelete) return;

    try {
      const response = await fetch(
        `https://voxhub.onrender.com/apartments/${apartmentToDelete.id}`,
        { method: "DELETE" }
      );

      if (!response.ok) {
        Alert.alert("Greška", "Nije moguće obrisati");
        return;
      }

      setApartments((prev: any) =>
        prev.filter((apt: any) => apt.id !== apartmentToDelete.id)
      );
      setShowDeleteModal(false);
      setApartmentToDelete(null);
      Alert.alert("Uspeh", "Nekretnina je obrisana");
    } catch (err) {
      Alert.alert("Greška", "Problem sa serverom");
    }
  };
  const sendAccessEmail = async () => {
    if (!workerEmail || !selectedApartment) {
      alert("Unesi email radnika");
      return;
    }

    setSendingEmail(true);
    try {
      const res = await fetch("https://voxhub.onrender.com/send-access-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workerEmail,
          apartmentName: selectedApartment.name,
          apartmentId: selectedApartment.id,
          ownerName: selectedApartment.ownerName || "vlasnik",
        }),
      });

      const data = await res.json();
      if (res.ok) {
        alert("Mejl poslat radniku!");
        setWorkerEmail("");
      } else {
        alert(data.error || "Greška pri slanju");
      }
    } catch (err) {
      alert("Greška u konekciji");
    } finally {
      setSendingEmail(false);
    }
  };
  const [apartmentToDelete, setApartmentToDelete] = useState<Apartment | null>(
    null
  );
  const [search, setSearch] = useState("");
  const [showPriceSetup, setShowPriceSetup] = useState(false);
  const [basePrice, setBasePrice] = useState("45");
  const [monthlyPrices, setMonthlyPrices] = useState<Record<number, string>>(
    {}
  );
  const [rightSidebarOpen, setRightSidebarOpen] = useState(false);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [guestName, setGuestName] = useState("");
  const toggleFavorite = (id: number) => {
    setFavorites((prev: number[]) =>
      prev.includes(id) ? prev.filter((f: number) => f !== id) : [...prev, id]
    );
  };
  const [sortType, setSortType] = useState("price-asc");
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
  const [showEditApartment, setShowEditApartment] = useState(false);
  const [editingApartment, setEditingApartment] = useState<any>(null);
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
    {
      start: string;
      end: string;
      name: string;
      phone: string;
      guests: number;
      total: number;
      id?: string;
    }[]
  >([]);
  const [priceRanges, setPriceRanges] = useState<PriceRange[]>([]);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [pickerCurrentDate, setPickerCurrentDate] = useState(new Date());
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [pickerYear, setPickerYear] = useState(currentDate.getFullYear());
  const isRadnik = role === "radnik";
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
  const [showMap, setShowMap] = useState(false);
  const [aptName, setAptName] = useState("");
  const [aptImages, setAptImages] = useState<string[]>([]);
  const [aptLocation, setAptLocation] = useState("");
  const [aptDescription, setAptDescription] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [maxGuests, setMaxGuests] = useState("");
  const [amenities, setAmenities] = useState<string[]>([]);
  const amenityOptions = [
    "WiFi",
    "Parking",
    "Klima",
    "Kuhinja",
    "TV",
    "Mašina za veš",
    "Bazen",
    "Pet-friendly",
    "Balkon",
    "Terasa",
  ];
  const topPadding = Platform.OS === "web" ? 10 : insets.top + 10;
  const selectApartment = (apt: any) => {
    setSelectedApartment(apt);
    if (isTurista) {
      setShowDetails(true);
      setShowCalendar(false);
    } else if (apt.for_sale || apt.forSale) {
      // Prodaja
      setShowDetails(true);
      setShowCalendar(false);
    } else {
      // Izdavanje
      setShowCalendar(true);
      setShowDetails(false);
    }
  };
  const [filterGuests, setFilterGuests] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [filterRating, setFilterRating] = useState("");
  const [filterAmenities, setFilterAmenities] = useState<string[]>([]);
  const [filterDistance, setFilterDistance] = useState("");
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
    if (selected < today) return false;

    if (selectingDate === "filterTo" && filterDateFrom) {
      const fromDate = parseDate(filterDateFrom);
      fromDate.setHours(0, 0, 0, 0);
      if (selected < fromDate) return false;
    }

    return true;
  };

  const isDateBooked = (day: number, month: number, year: number) => {
    const date = new Date(year, month, day);
    return bookedRanges.some(
      (r) => date >= parseDate(r.start) && date < parseDate(r.end)
    );
  };

  const getGuestForDate = (day: number, month: number, year: number) => {
    const date = new Date(year, month, day);
    return bookedRanges.find(
      (r) => date >= parseDate(r.start) && date < parseDate(r.end)
    );
  };

  const getInitials = (name: string) => {
    if (!name) return "";
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0][0].toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const getPriceForDate = (day: number, month: number, year: number) => {
    const currentDayMonth = month * 100 + day;

    // 1. Specijalni periodi (važe svake godine)
    for (const range of specialRanges) {
      if (!range.from || !range.to || !range.price) continue;

      const [fromDay, fromMonth] = range.from.split(".").map(Number);
      const [toDay, toMonth] = range.to.split(".").map(Number);

      const start = (fromMonth - 1) * 100 + fromDay;
      const end = (toMonth - 1) * 100 + toDay;

      // Ako period prelazi u sledeću godinu (npr. 25.12 – 05.01)
      if (start > end) {
        if (currentDayMonth >= start || currentDayMonth <= end) {
          return Number(range.price);
        }
      } else {
        if (currentDayMonth >= start && currentDayMonth <= end) {
          return Number(range.price);
        }
      }
    }

    // 2. Mesečna cena
    if (yearlyPrices[month] !== undefined) {
      return yearlyPrices[month];
    }

    return Number(basePrice) || 50;
  };

  const getCurrentPrice = (apt: any) => {
    if (!apt.price_rules) return apt.pricePerNight || 0;

    const today = new Date();
    const day = today.getDate();
    const month = today.getMonth();
    const year = today.getFullYear();

    // Specijalni periodi
    if (apt.price_rules.specialRanges) {
      for (const range of apt.price_rules.specialRanges) {
        if (!range.from || !range.to || !range.price) continue;
        const [fromDay, fromMonth] = range.from.split(".").map(Number);
        const [toDay, toMonth] = range.to.split(".").map(Number);
        const start = (fromMonth - 1) * 100 + fromDay;
        const end = (toMonth - 1) * 100 + toDay;
        const current = month * 100 + day;

        if (start > end) {
          if (current >= start || current <= end) return Number(range.price);
        } else {
          if (current >= start && current <= end) return Number(range.price);
        }
      }
    }

    // Mesečna cena
    if (apt.price_rules.monthlyPrices?.[month] !== undefined) {
      return apt.price_rules.monthlyPrices[month];
    }

    return apt.price_rules.basePrice || apt.pricePerNight || 0;
  };

  const [specialRanges, setSpecialRanges] = useState<
    { from: string; to: string; price: string }[]
  >([{ from: "", to: "", price: "" }]);

  const getCityAttractions = (city: string) => {
    const data: Record<string, { name: string; type: string }[]> = {
      Zlatibor: [
        { name: "Tornik", type: "Skijalište" },
        { name: "Gold Gondola", type: "Žičara" },
        { name: "Stopića pećina", type: "Pećina" },
      ],
      Beograd: [
        { name: "Kalemegdan", type: "Tvrđava" },
        { name: "Skadarlija", type: "Ulica" },
        { name: "Ada Ciganlija", type: "Jezero" },
      ],
      "Novi Sad": [
        { name: "Petrovaradin", type: "Tvrđava" },
        { name: "Dunavski park", type: "Park" },
      ],
    };
    return (
      data[city] || [
        { name: "Centar grada", type: "Šetnja" },
        { name: "Lokalna kuhinja", type: "Hrana" },
      ]
    );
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

  const saveApartment = async () => {
    if (!aptName || !aptLocation || !ownerName || !ownerEmail || !ownerPhone) {
      alert("Popuni sva polja");
      return;
    }

    try {
      const res = await fetch("https://voxhub.onrender.com/apartments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          owner_id: userId || null,
          name: aptName,
          city: extractCity(aptLocation),
          address: aptLocation,
          description: aptDescription || "Nema opisa.",
          images: aptImages,
          ownerName,
          ownerEmail,
          ownerPhone,
          forSale: rentOrBuy === "buy",
          max_guests: Number(maxGuests) || 1,
          amenities,
          type: "Apartman",
          price_per_night:
            rentOrBuy === "buy" ? Number(salePrice) || null : null,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        alert("Nekretnina sačuvana!");
        if (rentOrBuy === "rent") {
          setShowPriceSetup(true);
        }
        setApartments((prev: any[]) => [data, ...prev]);

        // Reset
        setAptName("");
        setAptImages([]);
        setAptLocation("");
        setAptDescription("");
        setOwnerName("");
        setOwnerEmail("");
        setOwnerPhone("");
        setMaxGuests("");
        setAmenities([]);
        setSalePrice("");
        setShowAddApartment(false);
      } else {
        alert("Greška: " + (data.error || "Nešto je pošlo po zlu"));
      }
    } catch (err) {
      console.error(err);
      alert("Greška pri čuvanju");
    }
  };

  const updateApartment = async () => {
    if (!aptName || !aptLocation || !ownerName || !ownerEmail || !ownerPhone) {
      alert("Popuni sva obavezna polja");
      return;
    }

    try {
      const payload = {
        name: aptName,
        city: extractCity(aptLocation),
        address: aptLocation,
        description: aptDescription || "Nema opisa.",
        images: aptImages,
        owner_name: ownerName,
        owner_email: ownerEmail,
        owner_phone: ownerPhone,
        max_guests: Number(maxGuests) || 1,
        amenities: amenities,
        price_per_night:
          editingApartment.for_sale || editingApartment.forSale
            ? Number(salePrice) || null
            : null,
      };

      console.log("Šaljem:", payload);
      console.log(
        "URL:",
        `https://voxhub.onrender.com/apartments/${editingApartment.id}`
      );

      const res = await fetch(
        `https://voxhub.onrender.com/apartments/${editingApartment.id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = await res.json().catch(() => ({}));
      console.log("Status:", res.status);
      console.log("Response:", data);

      if (res.ok) {
        alert("Izmene sačuvane!");
        setShowEditApartment(false);
        setShowDetails(true);

        // Ažuriraj selectedApartment da odmah prikaže nove podatke
        setSelectedApartment((prev: any) => ({
          ...prev,
          name: aptName,
          location: aptLocation,
          city: extractCity(aptLocation),
          description: aptDescription,
          owner_name: ownerName,
          amenities: amenities,
          owner_email: ownerEmail,
          owner_phone: ownerPhone,
          max_guests: Number(maxGuests) || 1,
          images: aptImages,
        }));

        // Osveži listu apartmana
        setApartments((prev: any[]) =>
          prev.map((a) =>
            a.id === editingApartment.id
              ? {
                  ...a,
                  name: aptName,
                  location: aptLocation,
                  city: extractCity(aptLocation),
                  description: aptDescription,
                  owner_name: ownerName,
                  owner_email: ownerEmail,
                  owner_phone: ownerPhone,
                  max_guests: Number(maxGuests) || 1,
                  amenities: amenities,
                  images: aptImages,
                }
              : a
          )
        );
      } else {
        alert(
          `Greška: ${res.status} - ${data.message || data.error || "Nepoznata greška"}`
        );
      }
    } catch (err: any) {
      console.error(err);
      alert("Greška u konekciji: " + err.message);
    }
  };

  const saveGuest = async () => {
    if (!checkInDate || !checkOutDate || !guestName.trim()) {
      alert("Unesi ime, datum dolaska i odlaska");
      return;
    }
    if (!selectedApartment) {
      alert("Nije izabran apartman");
      return;
    }

    const nights = calculateNights(checkInDate, checkOutDate);
    const total = nights * 50;

    try {
      const res = await fetch("https://voxhub.onrender.com/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apartment_id: selectedApartment.id,
          start_date: checkInDate.split(".").reverse().join("-"),
          end_date: checkOutDate.split(".").reverse().join("-"),
          status: "confirmed",
          total_price: total,
          guest_name: guestName.trim(),
          guest_phone: guestPhone.trim(),
          guests_count: Number(guestCount) || 1,
        }),
      });

      if (res.ok) {
        const data = await res.json();

        setBookedRanges((prev) => [
          ...prev,
          {
            start: checkInDate,
            end: checkOutDate,
            name: guestName.trim(),
            phone: guestPhone.trim(),
            guests: Number(guestCount) || 1,
            total,
            id: data.id,
          },
        ]);

        setCheckInDate("");
        setCheckOutDate("");
        setGuestName("");
        setGuestPhone("");
        setGuestCount("1");
        setShowAddGuest(false);
        setSelectingDate(null);
        alert("Gost sačuvan");
      } else {
        const err = await res.json().catch(() => ({}));
        alert(
          "Greška: " + (err.message || err.error || "Nije moguće sačuvati")
        );
      }
    } catch (e) {
      console.error(e);
      alert("Greška u konekciji");
    }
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
    else if (selectingDate === "priceStart") {
      const newRanges = [...formSpecialRanges];
      newRanges[0].from = f;
      setFormSpecialRanges(newRanges);
    } else if (selectingDate === "priceEnd") {
      const newRanges = [...formSpecialRanges];
      newRanges[0].to = f;
      setFormSpecialRanges(newRanges);
    } else if (selectingDate === "filterFrom") {
      setFilterDateFrom(f);
    } else if (selectingDate === "filterTo") {
      if (filterDateFrom) {
        const fromDate = parseDate(filterDateFrom);
        const toDate = parseDate(f);
        if (toDate < fromDate) {
          Alert.alert("Greška", "Datum do ne može biti pre datuma od");
          setShowDatePicker(false);
          setSelectingDate(null);
          return;
        }
      }
      setFilterDateTo(f);
    }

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
      const guest = getGuestForDate(day, month, year);

      days.push(
        <Pressable
          key={day}
          style={[styles.day, booked ? styles.dayBooked : styles.dayFree]}
          onPress={() => {
            if (guest) {
              setSelectedGuest(guest);
              setShowGuestDetails(true);
            }
          }}
        >
          <Text style={styles.dayText}>{day}</Text>
          {booked && guest ? (
            <Text style={styles.priceText}>{getInitials(guest.name)}</Text>
          ) : (
            !booked && <Text style={styles.priceText}>{price}€</Text>
          )}
        </Pressable>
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

  const sortedCities = [...new Set(apartments.map((a: any) => a.city))].sort(
    (a: any, b: any) =>
      sortOrder === "az" ? a.localeCompare(b) : b.localeCompare(a)
  );
  const getFilteredApartments = () => {
    return apartments.filter((apt: any) => {
      // Izdavanje / Prodaja
      if (rentOrBuy === "rent" && apt.for_sale) return false;
      if (rentOrBuy === "buy" && !apt.for_sale) return false;

      // Tip
      if (filterPropertyType !== "Sve" && apt.type !== filterPropertyType)
        return false;

      // Cena
      if (apt.pricePerNight && apt.pricePerNight > filterPrice) return false;

      // Sobe
      if (filterRooms && apt.rooms && apt.rooms < Number(filterRooms))
        return false;

      // Kreveti
      if (filterBeds && apt.beds && apt.beds < Number(filterBeds)) return false;

      // Gosti
      if (filterGuests && apt.maxGuests && apt.maxGuests < Number(filterGuests))
        return false;

      // Pretraga
      if (search) {
        const q = search.toLowerCase();
        const match =
          apt.name?.toLowerCase().includes(q) ||
          apt.city?.toLowerCase().includes(q) ||
          apt.location?.toLowerCase().includes(q);
        if (!match) return false;
      }

      return true;
    });
  };

  return (
    <View style={{ flex: 1, flexDirection: "row" }}>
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
            {rentOrBuy === "buy" && (
              <>
                <Text style={styles.formLabel}>Ukupna cena (€) *</Text>
                <TextInput
                  style={styles.formInput}
                  value={salePrice}
                  onChangeText={setSalePrice}
                  keyboardType="numeric"
                  placeholder="npr. 85000"
                />
              </>
            )}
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

            <Text style={styles.formLabel}>Maksimalan broj gostiju *</Text>
            <TextInput
              style={styles.formInput}
              value={maxGuests}
              onChangeText={setMaxGuests}
              placeholder="npr. 4"
              keyboardType="numeric"
            />

            <Text style={styles.formLabel}>Sadržaj</Text>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 8,
                marginTop: 8,
                marginBottom: 12,
              }}
            >
              {amenityOptions.map((item) => {
                const selected = amenities.includes(item);
                return (
                  <Pressable
                    key={item}
                    onPress={() => {
                      setAmenities((prev) =>
                        selected
                          ? prev.filter((a) => a !== item)
                          : [...prev, item]
                      );
                    }}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: 20,
                      backgroundColor: selected ? "#007AFF" : "#eee",
                    }}
                  >
                    <Text style={{ color: selected ? "#fff" : "#333" }}>
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable style={styles.saveGuestButton} onPress={saveApartment}>
              <Text style={styles.saveGuestText}>Sačuvaj</Text>
            </Pressable>
          </ScrollView>
        ) : showDetails && selectedApartment ? (
          <ApartmentDetails
            apartment={
              apartments.find((a: any) => a.id === selectedApartment.id) ||
              selectedApartment
            }
            onBack={() => {
              setShowDetails(false);
              setSelectedApartment(null);
            }}
            isTurista={isTurista}
            userId={userId}
            onEdit={(apt) => {
              console.log("=== EDIT OTVOREN ===");
              console.log(apt);

              // Prvo postavi sve state-ove
              setAptName(apt.name || "");
              setAptLocation(apt.address || apt.location || apt.city || "");
              setAptDescription(apt.description || "");
              setOwnerName(apt.owner_name || "");
              setOwnerEmail(apt.owner_email || "");
              setOwnerPhone(apt.owner_phone || "");
              setMaxGuests(String(apt.max_guests || ""));
              setAmenities(apt.amenities || []);
              setSalePrice(
                apt.price_per_night ? String(apt.price_per_night) : ""
              );
              setAptImages(
                Array.isArray(apt.images)
                  ? apt.images.map((img: any) =>
                      typeof img === "string" ? img : img.image_url
                    )
                  : []
              );

              // Tek onda otvori formu
              setEditingApartment(apt);
              setShowEditApartment(true);
            }}
            onRate={(apartmentId, stars) => {
              setApartments((prev: any[]) =>
                prev.map((apt) => {
                  if (apt.id !== apartmentId) return apt;

                  const existing = apt.ocene || [];
                  const currentUserId = "current-user";
                  const alreadyRated = existing.findIndex(
                    (o: any) => o.userId === currentUserId
                  );

                  let newOcene;
                  if (alreadyRated >= 0) {
                    newOcene = existing.map((o: any, i: number) =>
                      i === alreadyRated ? { ...o, ocena: stars } : o
                    );
                  } else {
                    newOcene = [
                      ...existing,
                      { userId: currentUserId, ocena: stars },
                    ];
                  }

                  return { ...apt, ocene: newOcene };
                })
              );
            }}
          />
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
            {role !== "radnik" && (
              <View
                style={{
                  alignItems: "center",
                  marginTop: 20,
                  marginBottom: 40,
                }}
              >
                <Pressable
                  style={styles.editButton}
                  onPress={() => {
                    setFormSpecialRanges([{ from: "", to: "", price: "" }]);
                    setShowEditPrice(true);
                  }}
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
              <TextInput
                style={[
                  styles.searchInput,
                  {
                    flex: 1,
                    marginLeft: 0,
                    marginRight: 8,
                  },
                ]}
                placeholder="Pretraži nekretnine..."
                value={search}
                onChangeText={setSearch}
              />

              {isTurista && (
                <Pressable
                  style={styles.filterBtn}
                  onPress={() => setShowFilters(!showFilters)}
                >
                  <Text style={styles.filterBtnText}>🔍</Text>
                </Pressable>
              )}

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
                    setSortType("price-asc");
                    setSortMenuOpen(false);
                  }}
                >
                  <Text
                    style={[
                      styles.sortOption,
                      sortType === "price-asc" && styles.sortOptionActive,
                    ]}
                  >
                    Najjeftinije
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    setSortType("price-desc");
                    setSortMenuOpen(false);
                  }}
                >
                  <Text
                    style={[
                      styles.sortOption,
                      sortType === "price-desc" && styles.sortOptionActive,
                    ]}
                  >
                    Najskuplje
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    setSortType("rating-desc");
                    setSortMenuOpen(false);
                  }}
                >
                  <Text
                    style={[
                      styles.sortOption,
                      sortType === "rating-desc" && styles.sortOptionActive,
                    ]}
                  >
                    Najbolja ocena
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    setSortType("rating-asc");
                    setSortMenuOpen(false);
                  }}
                >
                  <Text
                    style={[
                      styles.sortOption,
                      sortType === "rating-asc" && styles.sortOptionActive,
                    ]}
                  >
                    Najgora ocena
                  </Text>
                </Pressable>
              </View>
            )}

            {showFilters && (
              <ScrollView
                style={styles.filtersBox}
                contentContainerStyle={{ paddingBottom: 20 }}
                showsVerticalScrollIndicator={true}
              >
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
                {/* Broj gostiju */}
                <Text style={styles.filterLabel}>Broj gostiju</Text>
                <TextInput
                  style={styles.filterInput}
                  placeholder="Npr. 4"
                  value={filterGuests}
                  onChangeText={setFilterGuests}
                  keyboardType="numeric"
                />

                {/* Ocena */}
                <Text style={styles.filterLabel}>Minimalna ocena</Text>
                <View style={styles.typeRow}>
                  {["Sve", "3+", "4+", "4.5+"].map((r) => (
                    <Pressable
                      key={r}
                      style={[
                        styles.typeBtn,
                        filterRating === r && styles.typeBtnActive,
                      ]}
                      onPress={() => setFilterRating(r)}
                    >
                      <Text
                        style={[
                          styles.typeBtnText,
                          filterRating === r && styles.typeBtnTextActive,
                        ]}
                      >
                        {r}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                {/* Sadržaji */}
                <Text style={styles.filterLabel}>Sadržaji</Text>
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                >
                  {[
                    "WiFi",
                    "Parking",
                    "Klima",
                    "Bazen",
                    "Kuhinja",
                    "TV",
                    "Pet-friendly",
                  ].map((item) => {
                    const selected = filterAmenities.includes(item);
                    return (
                      <Pressable
                        key={item}
                        style={[
                          styles.typeBtn,
                          selected && styles.typeBtnActive,
                          { marginBottom: 8 },
                        ]}
                        onPress={() => {
                          setFilterAmenities((prev) =>
                            selected
                              ? prev.filter((a) => a !== item)
                              : [...prev, item]
                          );
                        }}
                      >
                        <Text
                          style={[
                            styles.typeBtnText,
                            selected && styles.typeBtnTextActive,
                          ]}
                        >
                          {item}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Udaljenost od centra */}
                <Text style={styles.filterLabel}>Udaljenost od centra</Text>
                <View style={styles.typeRow}>
                  {["Sve", "do 1 km", "do 3 km", "do 5 km"].map((d) => (
                    <Pressable
                      key={d}
                      style={[
                        styles.typeBtn,
                        filterDistance === d && styles.typeBtnActive,
                      ]}
                      onPress={() => setFilterDistance(d)}
                    >
                      <Text
                        style={[
                          styles.typeBtnText,
                          filterDistance === d && styles.typeBtnTextActive,
                        ]}
                      >
                        {d}
                      </Text>
                    </Pressable>
                  ))}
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
                  onPress={() => {
                    setShowFilters(false);
                    // Filtriranje se automatski radi preko getFilteredApartments()
                  }}
                >
                  <Text style={styles.applyFilterText}>Primeni</Text>
                </Pressable>
              </ScrollView>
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

            <ScrollView
              style={{ flex: 1, marginTop: 10 }}
              contentContainerStyle={{ paddingBottom: 100 }}
            >
              {(() => {
                const filtered = getFilteredApartments();
                const filteredCities = [
                  ...new Set(filtered.map((a: any) => a.city)),
                ].sort((a: any, b: any) =>
                  sortOrder === "az" ? a.localeCompare(b) : b.localeCompare(a)
                );

                return (
                  <>
                    {filteredCities.map((city) => {
                      let cityApartments = filtered.filter(
                        (a: any) => a.city === city
                      );

                      // Sortiranje
                      cityApartments = cityApartments.sort((a: any, b: any) => {
                        const priceA = getCurrentPrice(a);
                        const priceB = getCurrentPrice(b);

                        if (sortType === "price-asc") return priceA - priceB;
                        if (sortType === "price-desc") return priceB - priceA;
                        if (sortType === "rating-desc")
                          return (b.rating || 0) - (a.rating || 0);
                        if (sortType === "rating-asc")
                          return (a.rating || 0) - (b.rating || 0);
                        return 0;
                      });

                      if (cityApartments.length === 0) return null;

                      return (
                        <View key={String(city)} style={{ marginBottom: 24 }}>
                          <Text style={styles.cityTitle}>{String(city)}</Text>

                          {!!search && (
                            <ScrollView
                              horizontal
                              showsHorizontalScrollIndicator={false}
                              style={{ marginBottom: 12 }}
                            >
                              <View style={styles.cardsRow}>
                                <Pressable
                                  onPress={() => {
                                    Alert.alert(
                                      `Zanimljivosti - ${String(city)}`,
                                      getCityAttractions(String(city))
                                        .map((a) => `• ${a.name} (${a.type})`)
                                        .join("\n")
                                    );
                                  }}
                                  style={{
                                    width: 160,
                                    height: 80,
                                    backgroundColor: "#e8f4fd",
                                    borderRadius: 10,
                                    borderWidth: 1,
                                    borderColor: "#b8d4e8",
                                    justifyContent: "center",
                                    alignItems: "center",
                                    padding: 8,
                                  }}
                                >
                                  <Text
                                    style={{ fontWeight: "600", fontSize: 14 }}
                                  >
                                    Zanimljivosti
                                  </Text>
                                  <Text
                                    style={{
                                      fontSize: 12,
                                      color: "#555",
                                      marginTop: 4,
                                    }}
                                  >
                                    {String(city)}
                                  </Text>
                                </Pressable>
                              </View>
                            </ScrollView>
                          )}

                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                          >
                            <View style={styles.cardsRow}>
                              {cityApartments
                                .sort((a: any, b: any) => {
                                  const getRating = (apt: any) => {
                                    const ocene = apt.ocene || [];
                                    if (!ocene.length) return 0;
                                    return (
                                      ocene.reduce(
                                        (s: number, o: any) => s + o.ocena,
                                        0
                                      ) / ocene.length
                                    );
                                  };

                                  if (sortType === "price-asc")
                                    return (
                                      (a.pricePerNight || 0) -
                                      (b.pricePerNight || 0)
                                    );
                                  if (sortType === "price-desc")
                                    return (
                                      (b.pricePerNight || 0) -
                                      (a.pricePerNight || 0)
                                    );
                                  if (sortType === "rating-desc")
                                    return getRating(b) - getRating(a);
                                  if (sortType === "rating-asc")
                                    return getRating(a) - getRating(b);
                                  return 0;
                                })
                                .map((apt: any) => (
                                  <Pressable
                                    key={apt.id}
                                    style={styles.apartmentCard}
                                    onPress={() => selectApartment(apt)}
                                  >
                                    {/* Favorite zvezdica */}
                                    <Pressable
                                      style={styles.favoriteBtn}
                                      onPress={(e) => {
                                        e.stopPropagation();
                                        toggleFavorite(apt.id);
                                      }}
                                    >
                                      <Text style={styles.favoriteStar}>
                                        {favorites.includes(apt.id) ? "★" : "☆"}
                                      </Text>
                                    </Pressable>

                                    <Text style={styles.cardName}>
                                      {apt.name}
                                    </Text>

                                    {/* Ocena */}
                                    <View
                                      style={{
                                        flexDirection: "row",
                                        alignItems: "center",
                                        marginTop: 2,
                                      }}
                                    >
                                      <Text
                                        style={{
                                          color: "#FFD700",
                                          fontSize: 13,
                                        }}
                                      >
                                        ★
                                      </Text>
                                      <Text
                                        style={{
                                          fontSize: 12,
                                          color: "#666",
                                          marginLeft: 3,
                                        }}
                                      >
                                        {(() => {
                                          const ocene = apt.ocene || [];
                                          if (!ocene.length) return "—";
                                          const avg =
                                            ocene.reduce(
                                              (sum: number, o: any) =>
                                                sum + o.ocena,
                                              0
                                            ) / ocene.length;
                                          return avg.toFixed(1);
                                        })()}
                                      </Text>
                                    </View>

                                    <Text style={styles.cardPrice}>
                                      {apt.for_sale || apt.forSale
                                        ? apt.price_per_night
                                          ? `${apt.price_per_night}€`
                                          : "Cena na upit"
                                        : getCurrentPrice(apt) > 0
                                          ? `${getCurrentPrice(apt)}€`
                                          : "Cena na upit"}
                                    </Text>
                                  </Pressable>
                                ))}
                            </View>
                          </ScrollView>
                        </View>
                      );
                    })}

                    {filteredCities.length === 0 && (
                      <View
                        style={{
                          alignItems: "center",
                          marginTop: 80,
                          paddingHorizontal: 20,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 18,
                            color: "#888",
                            textAlign: "center",
                          }}
                        >
                          Nema rezultata za odabrane filtere
                        </Text>
                        <Text
                          style={{
                            fontSize: 14,
                            color: "#aaa",
                            marginTop: 8,
                            textAlign: "center",
                          }}
                        >
                          Pokušaj da promeniš kriterijume pretrage
                        </Text>
                      </View>
                    )}
                  </>
                );
              })()}
            </ScrollView>

            {role === "vlasnik" && (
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

        {showEditApartment && editingApartment && !isTurista && (
          <ScrollView style={{ flex: 1, padding: 16 }}>
            <View style={styles.formHeader}>
              <Text style={styles.formTitle}>Izmeni nekretninu</Text>
              <Pressable onPress={() => setShowEditApartment(false)}>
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

            <Text style={styles.formLabel}>Maksimalan broj gostiju</Text>
            <TextInput
              style={styles.formInput}
              value={maxGuests}
              onChangeText={setMaxGuests}
              keyboardType="numeric"
              placeholder="npr. 4"
            />

            {/* Sadržaji */}
            <Text style={styles.formLabel}>Sadržaji</Text>
            <View style={styles.amenitiesContainer}>
              {[
                "Kuhinja",
                "Parking",
                "Bazen",
                "Balkon",
                "WiFi",
                "Klima",
                "TV",
                "Mašina za pranje veša",
              ].map((item) => (
                <Pressable
                  key={item}
                  style={[
                    styles.amenityButton,
                    amenities.includes(item) && styles.amenityButtonSelected,
                  ]}
                  onPress={() => {
                    setAmenities((prev) =>
                      prev.includes(item)
                        ? prev.filter((a) => a !== item)
                        : [...prev, item]
                    );
                  }}
                >
                  <Text
                    style={[
                      styles.amenityText,
                      amenities.includes(item) && styles.amenityTextSelected,
                    ]}
                  >
                    {item}
                  </Text>
                </Pressable>
              ))}
            </View>

            {editingApartment.for_sale || editingApartment.forSale ? (
              <>
                <Text style={styles.formLabel}>Ukupna cena (€) *</Text>
                <TextInput
                  style={styles.formInput}
                  value={salePrice}
                  onChangeText={setSalePrice}
                  keyboardType="numeric"
                  placeholder="npr. 85000"
                />
              </>
            ) : null}

            <Text style={styles.formLabel}>Ime i prezime vlasnika *</Text>
            <TextInput
              style={styles.formInput}
              value={ownerName}
              onChangeText={setOwnerName}
            />

            <Text style={styles.formLabel}>Email vlasnika *</Text>
            <TextInput
              style={styles.formInput}
              value={ownerEmail}
              onChangeText={setOwnerEmail}
              keyboardType="email-address"
            />

            <Text style={styles.formLabel}>Telefon vlasnika *</Text>
            <TextInput
              style={styles.formInput}
              value={ownerPhone}
              onChangeText={setOwnerPhone}
              keyboardType="phone-pad"
            />

            <Pressable style={styles.saveGuestButton} onPress={updateApartment}>
              <Text style={styles.saveGuestText}>Sačuvaj izmene</Text>
            </Pressable>

            <Pressable
              style={[
                styles.saveGuestButton,
                { backgroundColor: "#666", marginTop: 8 },
              ]}
              onPress={() => setShowEditApartment(false)}
            >
              <Text style={styles.saveGuestText}>Odustani</Text>
            </Pressable>
          </ScrollView>
        )}

        <Modal visible={showDatePicker} transparent animationType="fade">
          <View style={[styles.modalOverlay, { zIndex: 9999 }]}>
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
                  <Text>
                    Lokacija:{" "}
                    {apartmentToDelete.city || apartmentToDelete.location}
                  </Text>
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
                  <Pressable
                    style={[
                      styles.saveGuestButton,
                      { backgroundColor: "#6c757d", marginTop: 10 },
                    ]}
                    onPress={() => setApartmentToDelete(null)}
                  >
                    <Text style={styles.saveGuestText}>Nazad</Text>
                  </Pressable>
                </View>
              ) : (
                <ScrollView>
                  {apartments.map((apt: any) => (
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
        {role !== "radnik" && (
          <Modal
            visible={showEditPrice && !showDatePicker}
            transparent
            animationType="fade"
          >
            <View style={styles.modalOverlay}>
              <View
                style={[
                  styles.miniCalendarModal,
                  { width: 380, maxHeight: "90%" },
                ]}
              >
                <Text style={styles.formTitle}>Izmeni cene</Text>

                {/* Specijalni periodi */}
                <Text style={styles.formLabel}>
                  Specijalni periodi (imaju prioritet)
                </Text>
                {formSpecialRanges.map((range, index) => (
                  <View key={index} style={{ marginBottom: 12 }}>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      <Pressable
                        style={[styles.formInput, { flex: 1 }]}
                        onPress={() => {
                          setSelectingDate("priceStart");
                          setShowDatePicker(true);
                        }}
                      >
                        <Text style={{ color: range.from ? "#000" : "#999" }}>
                          {range.from || "Od"}
                        </Text>
                      </Pressable>

                      <Pressable
                        style={[styles.formInput, { flex: 1 }]}
                        onPress={() => {
                          setSelectingDate("priceEnd");
                          setShowDatePicker(true);
                        }}
                      >
                        <Text style={{ color: range.to ? "#000" : "#999" }}>
                          {range.to || "Do"}
                        </Text>
                      </Pressable>

                      <TextInput
                        style={[
                          styles.formInput,
                          { width: 70, marginBottom: 0 },
                        ]}
                        value={range.price}
                        onChangeText={(text) => {
                          const newRanges = [...formSpecialRanges];
                          newRanges[index].price = text;
                          setFormSpecialRanges(newRanges);
                        }}
                        keyboardType="numeric"
                        placeholder="€"
                      />
                    </View>
                  </View>
                ))}

                <Pressable
                  style={[
                    styles.saveGuestButton,
                    { backgroundColor: "#007bff", marginTop: 4 },
                  ]}
                  onPress={() =>
                    setFormSpecialRanges([
                      ...formSpecialRanges,
                      { from: "", to: "", price: "" },
                    ])
                  }
                >
                  <Text style={styles.saveGuestText}>+ Dodaj period</Text>
                </Pressable>

                {/* Mesečne cene */}
                <Text style={[styles.formLabel, { marginTop: 20 }]}>
                  Cene po mesecima
                </Text>
                <ScrollView style={{ maxHeight: 260 }}>
                  {months.map((month, index) => (
                    <View
                      key={index}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        marginBottom: 8,
                      }}
                    >
                      <Text style={{ width: 100 }}>{month}</Text>
                      <TextInput
                        style={[styles.formInput, { flex: 1, marginBottom: 0 }]}
                        value={
                          monthlyPrices[index] ||
                          String(yearlyPrices[index] || basePrice)
                        }
                        onChangeText={(text) =>
                          setMonthlyPrices((prev) => ({
                            ...prev,
                            [index]: text,
                          }))
                        }
                        keyboardType="numeric"
                        placeholder={basePrice}
                      />
                    </View>
                  ))}
                </ScrollView>

                <Pressable
                  style={styles.saveGuestButton}
                  onPress={async () => {
                    const prices: Record<number, number> = {};
                    for (let i = 0; i < 12; i++) {
                      prices[i] = monthlyPrices[i]
                        ? Number(monthlyPrices[i])
                        : Number(basePrice);
                    }
                    setYearlyPrices(prices);

                    const existing =
                      selectedApartment?.price_rules?.specialRanges || [];
                    const newOnes = formSpecialRanges.filter(
                      (r) => r.from && r.to && r.price
                    );

                    const priceRules = {
                      basePrice: Number(basePrice),
                      monthlyPrices: prices,
                      specialRanges: [...existing, ...newOnes],
                    };

                    try {
                      const res = await fetch(
                        `https://voxhub.onrender.com/apartments/${selectedApartment.id}`,
                        {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ price_rules: priceRules }),
                        }
                      );

                      if (res.ok) {
                        const updated = {
                          ...selectedApartment,
                          price_rules: priceRules,
                        };
                        setSelectedApartment(updated);
                        setApartments((prev: any[]) =>
                          prev.map((a: any) =>
                            a.id === selectedApartment.id ? updated : a
                          )
                        );
                        setSpecialRanges(priceRules.specialRanges); // ažuriraj kalendar
                        alert("Cene sačuvane");
                      } else {
                        alert("Greška pri čuvanju");
                      }
                    } catch (err) {
                      alert("Greška u konekciji");
                    }

                    setShowEditPrice(false);
                    setFormSpecialRanges([{ from: "", to: "", price: "" }]);
                  }}
                >
                  <Text style={styles.saveGuestText}>Sačuvaj izmene</Text>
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
        {role !== "radnik" && (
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

                <TextInput
                  style={styles.formInput}
                  placeholder="Broj telefona"
                  value={guestPhone}
                  onChangeText={setGuestPhone}
                  keyboardType="phone-pad"
                />

                <TextInput
                  style={styles.formInput}
                  placeholder="Broj gostiju"
                  value={guestCount}
                  onChangeText={setGuestCount}
                  keyboardType="numeric"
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

        <Modal visible={showGuestDetails} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.miniCalendarModal}>
              <Text style={styles.formTitle}>Detalji boravka</Text>

              {selectedGuest && (
                <>
                  <Text style={styles.formLabel}>Gost</Text>
                  <Text style={styles.formInput}>{selectedGuest.name}</Text>

                  <Text style={styles.formLabel}>Od - Do</Text>
                  <Text style={styles.formInput}>
                    {selectedGuest.start} – {selectedGuest.end}
                  </Text>

                  <Text style={styles.formLabel}>Broj gostiju</Text>
                  <Text style={styles.formInput}>{selectedGuest.guests}</Text>

                  <Text style={styles.formLabel}>Telefon</Text>
                  <Text style={styles.formInput}>
                    {selectedGuest.phone || "Nije unet"}
                  </Text>

                  <Text style={styles.formLabel}>Ukupno</Text>
                  <Text
                    style={[
                      styles.formInput,
                      { color: "#28a745", fontWeight: "600" },
                    ]}
                  >
                    {selectedGuest.total}€
                  </Text>
                </>
              )}

              <Pressable
                style={[
                  styles.saveGuestButton,
                  { backgroundColor: "#666", marginTop: 16 },
                ]}
                onPress={() => setShowGuestDetails(false)}
              >
                <Text style={styles.saveGuestText}>Zatvori</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      </View>
      {(role?.toLowerCase() === "vlasnik" ||
        role?.toLowerCase() === "radnik") &&
        Platform.OS === "web" &&
        !showAddApartment &&
        !showEditApartment &&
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

                  {role?.toLowerCase() === "vlasnik" && (
                    <View style={{ marginTop: 20 }}>
                      <Text style={styles.label}>Pošalji pristup radniku</Text>
                      <TextInput
                        style={[styles.formInput, { marginTop: 8 }]}
                        placeholder="Email radnika"
                        value={workerEmail}
                        onChangeText={setWorkerEmail}
                        keyboardType="email-address"
                        autoCapitalize="none"
                      />
                      <Pressable
                        style={[styles.saveGuestButton, { marginTop: 10 }]}
                        onPress={sendAccessEmail}
                        disabled={sendingEmail}
                      >
                        <Text style={styles.saveGuestText}>
                          {sendingEmail ? "Šaljem..." : "Pošalji pristup"}
                        </Text>
                      </Pressable>
                    </View>
                  )}

                  {/* Ocena */}
                  <Text style={styles.label}>Ocena</Text>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      marginTop: 4,
                    }}
                  >
                    {[1, 2, 3, 4, 5].map((star) => {
                      const ocene = selectedApartment.ocene || [];
                      const avg =
                        ocene.length > 0
                          ? ocene.reduce(
                              (a: number, b: any) => a + b.ocena,
                              0
                            ) / ocene.length
                          : 0;
                      return (
                        <Text key={star} style={{ fontSize: 18 }}>
                          {star <= Math.round(avg) ? "★" : "☆"}
                        </Text>
                      );
                    })}
                    <Text style={{ marginLeft: 6, fontSize: 14 }}>
                      {(() => {
                        const ocene = selectedApartment.ocene || [];
                        return ocene.length > 0
                          ? (
                              ocene.reduce(
                                (a: number, b: any) => a + b.ocena,
                                0
                              ) / ocene.length
                            ).toFixed(2)
                          : "0.00";
                      })()}{" "}
                      ({(selectedApartment.ocene || []).length})
                    </Text>
                  </View>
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
      {/* Mapa dugme */}
      {!showAddApartment &&
        !showEditApartment &&
        !showDetails &&
        !showCalendar &&
        !showMap && (
          <Pressable style={styles.mapFab} onPress={() => setShowMap(true)}>
            <Text style={{ fontSize: 28 }}>🗺️</Text>
          </Pressable>
        )}

      {showMap && (
        <View style={styles.mapOverlay}>
          <View style={styles.mapContainer}>
            {Platform.OS === "web" ? (
              <iframe
                title="mapa"
                width="100%"
                height="100%"
                style={{ border: 0 }}
                src="https://www.openstreetmap.org/export/embed.html?bbox=19.5,43.7,20.2,44.1&layer=mapnik&marker=43.8563,19.8425"
              />
            ) : (
              <View
                style={{
                  flex: 1,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Text>Mapa (na telefonu kasnije)</Text>
              </View>
            )}
            <Pressable
              style={styles.closeMapBtn}
              onPress={() => setShowMap(false)}
            >
              <Text
                style={{
                  color: "#fff",
                  fontWeight: "600",
                }}
              >
                Zatvori mapu
              </Text>
            </Pressable>
          </View>
        </View>
      )}
      {showPriceSetup && (
        <Modal visible transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View
              style={[
                styles.miniCalendarModal,
                { width: 380, maxHeight: "90%" },
              ]}
            >
              <Text style={styles.formTitle}>Podesi cene</Text>

              {/* Specijalni periodi */}
              <Text style={styles.formLabel}>
                Specijalni periodi (imaju prioritet)
              </Text>
              {formSpecialRanges.map((range, index) => (
                <View key={index} style={{ marginBottom: 12 }}>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <Pressable
                      style={[styles.formInput, { flex: 1 }]}
                      onPress={() => {
                        setSelectingDate("priceStart");
                        setShowDatePicker(true);
                      }}
                    >
                      <Text style={{ color: range.from ? "#000" : "#999" }}>
                        {range.from || "Od"}
                      </Text>
                    </Pressable>

                    <Pressable
                      style={[styles.formInput, { flex: 1 }]}
                      onPress={() => {
                        setSelectingDate("priceEnd");
                        setShowDatePicker(true);
                      }}
                    >
                      <Text style={{ color: range.to ? "#000" : "#999" }}>
                        {range.to || "Do"}
                      </Text>
                    </Pressable>

                    <TextInput
                      style={[styles.formInput, { width: 70, marginBottom: 0 }]}
                      value={range.price}
                      onChangeText={(text) => {
                        const newRanges = [...formSpecialRanges];
                        newRanges[index].price = text;
                        setFormSpecialRanges(newRanges);
                      }}
                      keyboardType="numeric"
                      placeholder="€"
                    />
                  </View>
                </View>
              ))}

              <Pressable
                style={[
                  styles.saveGuestButton,
                  { backgroundColor: "#007bff", marginTop: 4 },
                ]}
                onPress={() =>
                  setFormSpecialRanges([
                    ...formSpecialRanges,
                    { from: "", to: "", price: "" },
                  ])
                }
              >
                <Text style={styles.saveGuestText}>+ Dodaj period</Text>
              </Pressable>

              {/* Mesečne cene */}
              <Text style={[styles.formLabel, { marginTop: 20 }]}>
                Cene po mesecima
              </Text>
              <ScrollView style={{ maxHeight: 260 }}>
                {months.map((month, index) => (
                  <View
                    key={index}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      marginBottom: 8,
                    }}
                  >
                    <Text style={{ width: 100 }}>{month}</Text>
                    <TextInput
                      style={[styles.formInput, { flex: 1, marginBottom: 0 }]}
                      value={
                        monthlyPrices[index] ||
                        String(yearlyPrices[index] || basePrice)
                      }
                      onChangeText={(text) =>
                        setMonthlyPrices((prev) => ({ ...prev, [index]: text }))
                      }
                      keyboardType="numeric"
                      placeholder={basePrice}
                    />
                  </View>
                ))}
              </ScrollView>

              <Pressable
                style={styles.saveGuestButton}
                onPress={() => {
                  const prices: Record<number, number> = {};
                  for (let i = 0; i < 12; i++) {
                    const val = monthlyPrices[i];
                    prices[i] = val ? Number(val) : Number(basePrice);
                  }
                  setYearlyPrices(prices);

                  const newOnes = formSpecialRanges.filter(
                    (r) => r.from && r.to && r.price
                  );
                  setSpecialRanges(newOnes);

                  alert("Cene sačuvane");
                  setShowPriceSetup(false);
                  setFormSpecialRanges([{ from: "", to: "", price: "" }]);
                }}
              >
                <Text style={styles.saveGuestText}>Sačuvaj cene</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.saveGuestButton,
                  { backgroundColor: "#666", marginTop: 8 },
                ]}
                onPress={() => setShowPriceSetup(false)}
              >
                <Text style={styles.saveGuestText}>Preskoči</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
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
    marginRight: 6,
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
    marginLeft: 6,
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
  favoriteBtn: {
    position: "absolute",
    bottom: 8,
    right: 8,
    backgroundColor: "rgba(255,255,255,0.9)",
    borderRadius: 16,
    width: 32,
    height: 32,
    justifyContent: "center",
    alignItems: "center",
  },
  favoriteStar: {
    fontSize: 18,
    color: "#FFD700",
  },
  mapFab: {
    position: "absolute",
    bottom: 24,
    right: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#007AFF",
    justifyContent: "center",
    alignItems: "center",
    elevation: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    zIndex: 999,
  },
  mapOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#fff",
    zIndex: 1000,
  },
  mapContainer: {
    flex: 1,
  },
  closeMapBtn: {
    position: "absolute",
    top: 16,
    right: 16,
    backgroundColor: "#dc3545",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  typeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16,
  },
  typeBtn: {
    backgroundColor: "#e9ecef",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
  },
  typeBtnActive: {
    backgroundColor: "#007bff",
  },
  typeBtnText: {
    color: "#333",
    fontSize: 14,
  },
  typeBtnTextActive: {
    color: "#fff",
    fontWeight: "600",
  },
  amenitiesContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16,
  },
  amenityButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#ddd",
    backgroundColor: "#f5f5f5",
  },
  amenityButtonSelected: {
    backgroundColor: "#007bff",
    borderColor: "#007bff",
  },
  amenityText: {
    color: "#333",
  },
  amenityTextSelected: {
    color: "#fff",
  },
});
