(function () {
  "use strict";

  var MISSION_TARGET = 12847;
  var MISSION_GOAL = 20000;

  var header = document.getElementById("header");
  var nav = document.getElementById("nav");
  var burger = document.getElementById("burger");

  window.addEventListener("scroll", function () {
    header.classList.toggle("scrolled", window.scrollY > 8);
  });

  burger.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    burger.setAttribute("aria-expanded", open ? "true" : "false");
    burger.textContent = open ? "✕" : "☰";
  });

  nav.addEventListener("click", function (event) {
    if (event.target.closest("a")) {
      nav.classList.remove("open");
      burger.setAttribute("aria-expanded", "false");
      burger.textContent = "☰";
    }
  });

  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    reveals.forEach(function (node) { revealObserver.observe(node); });
  } else {
    reveals.forEach(function (node) { node.classList.add("in"); });
  }

  var counterNode = document.getElementById("missionCounter");
  var progressNode = document.getElementById("missionProgress");
  var percentNode = document.getElementById("missionPercent");
  var counted = false;

  function formatNumber(value) {
    return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }

  function runCounter() {
    if (counted) return;
    counted = true;
    var start = performance.now();
    var duration = 1800;
    function frame(now) {
      var t = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - t, 3);
      counterNode.textContent = formatNumber(MISSION_TARGET * eased);
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    progressNode.style.width = Math.round((MISSION_TARGET / MISSION_GOAL) * 100) + "%";
    percentNode.textContent = Math.round((MISSION_TARGET / MISSION_GOAL) * 100) + "%";
  }

  var counterBox = document.querySelector(".counter-box");
  if ("IntersectionObserver" in window && counterBox) {
    var missionObserver = new IntersectionObserver(function (entries) {
      if (entries.some(function (entry) { return entry.isIntersecting; })) {
        runCounter();
        missionObserver.disconnect();
      }
    }, { threshold: 0.2 });
    missionObserver.observe(counterBox);
  } else {
    runCounter();
  }

  function asphalt(temp) {
    if (temp > 25) return Math.round(temp + 20);
    if (temp >= 15) return Math.round(temp + 10);
    if (temp >= 0) return Math.round(temp + 5);
    return Math.round(temp - 5);
  }

  function advice(air, surface, size) {
    var small = size === "small" || size === "cat";
    if (surface > 50) {
      return { level: "danger", text: "⚠️ Опасно! Гуляйте до 10:00 или после 20:00. Асфальт может обжечь лапы за секунды." };
    }
    if (surface >= 40) {
      return { level: "warn", text: "⚠️ Осторожно. Сократите прогулку, избегайте асфальта, берите воду." };
    }
    if (air < -10) {
      return {
        level: "danger",
        text: small
          ? "⚠️ Опасно! Сократите прогулку до 10 минут. Мелким породам — тёплый комбинезон."
          : "⚠️ Опасно! Сократите прогулку до 10 минут. Мелким породам — тёплый комбинезон."
      };
    }
    if (air < 0) {
      return { level: "warn", text: "❄️ Прохладно. Одевайте питомца, сократите прогулку." };
    }
    return { level: "ok", text: "✅ Отличное время для прогулки!" };
  }

  function weatherText(code) {
    if (code === 0) return { label: "ясно", emoji: "☀️" };
    if (code <= 3) return { label: "облачно", emoji: "⛅" };
    if (code <= 48) return { label: "туман", emoji: "🌫️" };
    if (code <= 67) return { label: "дождь", emoji: "🌧️" };
    if (code <= 77) return { label: "снег", emoji: "❄️" };
    if (code <= 82) return { label: "ливень", emoji: "🌦️" };
    return { label: "гроза", emoji: "⛈️" };
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  var cityInput = document.getElementById("cityInput");
  var petType = document.getElementById("petTypeSelect");
  var weatherBtn = document.getElementById("checkWeatherBtn");
  var weatherResult = document.getElementById("weatherResult");

  document.getElementById("quickCities").addEventListener("click", function (event) {
    var button = event.target.closest("[data-city]");
    if (!button) return;
    cityInput.value = button.getAttribute("data-city");
    checkWeather();
  });

  weatherBtn.addEventListener("click", checkWeather);
  cityInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") checkWeather();
  });

  function setLoading(node, text) {
    node.innerHTML = '<div class="loading-box"><span class="spinner"></span>' + text + "</div>";
  }

  function setError(node, text) {
    node.innerHTML = '<div class="error-box">' + text + "</div>";
  }

  async function checkWeather() {
    var city = cityInput.value.trim();
    if (!city) {
      setError(weatherResult, "Введите город");
      cityInput.focus();
      return;
    }
    weatherBtn.disabled = true;
    setLoading(weatherResult, "Загружаем погоду...");
    try {
      var place = await geocode(city);
      var url = "https://api.open-meteo.com/v1/forecast?latitude=" + place.latitude +
        "&longitude=" + place.longitude +
        "&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m" +
        "&timezone=auto";
      var response = await fetch(url);
      if (!response.ok) throw new Error("api");
      var data = await response.json();
      var current = data.current;
      if (!current) throw new Error("api");
      renderWeather(place, current);
    } catch (error) {
      if (error && error.message === "notfound") setError(weatherResult, "Город не найден. Проверьте название.");
      else setError(weatherResult, "Не удалось получить погоду. Попробуйте позже.");
    } finally {
      weatherBtn.disabled = false;
    }
  }

  async function geocode(city) {
    var url = "https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(city) + "&count=1&language=ru&format=json";
    var response = await fetch(url);
    if (!response.ok) throw new Error("api");
    var data = await response.json();
    if (!data.results || !data.results.length) {
      var fallback = await fetch("https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(city) + "&count=1&format=json");
      if (!fallback.ok) throw new Error("api");
      data = await fallback.json();
    }
    if (!data.results || !data.results.length) throw new Error("notfound");
    return data.results[0];
  }

  function renderWeather(place, current) {
    var air = Math.round(current.temperature_2m);
    var feels = Math.round(current.apparent_temperature);
    var surface = asphalt(current.temperature_2m);
    var sky = weatherText(current.weather_code);
    var tip = advice(current.temperature_2m, surface, petType.value);
    var name = place.name + (place.country ? ", " + place.country : "");
    weatherResult.innerHTML =
      '<div class="weather-hero">' +
        '<div><div class="weather-city">' + escapeHtml(name) + '</div>' +
        '<div class="weather-temp">' + air + "°</div>" +
        '<div class="weather-desc">' + sky.label + "</div></div>" +
        '<div class="weather-emoji">' + sky.emoji + "</div></div>" +
      '<div class="metric-grid">' +
        metric("Влажность", current.relative_humidity_2m + "%") +
        metric("Ветер", Math.round(current.wind_speed_10m) + " м/с") +
        metric("Ощущается", feels + " °C") +
        metric("Асфальт", surface + " °C") +
      "</div>" +
      '<div class="advice ' + tip.level + '">' + tip.text + "</div>";
  }

  function metric(label, value) {
    return '<div class="metric"><span>' + label + "</span><b>" + value + "</b></div>";
  }

  var photoDrop = document.getElementById("photoDrop");
  var photoInput = document.getElementById("photoInput");
  var previewWrap = document.getElementById("photoPreviewWrap");
  var analyzeBtn = document.getElementById("analyzeBtn");
  var aiResult = document.getElementById("aiResult");
  var currentImage = null;

  photoDrop.addEventListener("click", function () { photoInput.click(); });
  photoDrop.addEventListener("keydown", function (event) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      photoInput.click();
    }
  });
  ["dragenter", "dragover"].forEach(function (name) {
    photoDrop.addEventListener(name, function (event) {
      event.preventDefault();
      photoDrop.classList.add("drag");
    });
  });
  ["dragleave", "drop"].forEach(function (name) {
    photoDrop.addEventListener(name, function (event) {
      event.preventDefault();
      photoDrop.classList.remove("drag");
    });
  });
  photoDrop.addEventListener("drop", function (event) {
    var file = event.dataTransfer.files && event.dataTransfer.files[0];
    if (file) acceptFile(file);
  });
  photoInput.addEventListener("change", function () {
    if (photoInput.files && photoInput.files[0]) acceptFile(photoInput.files[0]);
  });

  function acceptFile(file) {
    if (!file.type || file.type.indexOf("image/") !== 0) {
      setError(aiResult, "Загрузите изображение");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError(aiResult, "Файл слишком большой (макс. 5 МБ)");
      return;
    }
    var reader = new FileReader();
    reader.onload = function () { showPreview(reader.result); };
    reader.readAsDataURL(file);
  }

  function showPreview(src) {
    currentImage = src;
    previewWrap.classList.remove("hidden");
    previewWrap.innerHTML = '<img class="photo-preview" alt="Превью фото питомца" src="' + src + '">';
    analyzeBtn.disabled = false;
    aiResult.innerHTML = "";
  }

  document.querySelectorAll("[data-sample]").forEach(function (button) {
    button.addEventListener("click", function () {
      showPreview(sampleImage(button.getAttribute("data-sample")));
    });
  });

  function sampleImage(kind) {
    var canvas = document.createElement("canvas");
    canvas.width = 420;
    canvas.height = 280;
    var ctx = canvas.getContext("2d");
    if (kind === "eyes") {
      ctx.fillStyle = "#d7c4a3";
      ctx.fillRect(0, 0, 420, 280);
      ctx.fillStyle = "#f4efe6";
      ctx.beginPath(); ctx.ellipse(150, 140, 54, 36, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(270, 140, 54, 36, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#3d7ea6";
      ctx.beginPath(); ctx.arc(150, 140, 16, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(270, 140, 16, 0, Math.PI * 2); ctx.fill();
    } else if (kind === "teeth") {
      ctx.fillStyle = "#c46b62";
      ctx.fillRect(0, 0, 420, 280);
      ctx.fillStyle = "#f7f3ea";
      for (var i = 0; i < 6; i++) {
        ctx.fillRect(70 + i * 48, 90, 36, 70);
      }
    } else {
      ctx.fillStyle = "#e7b089";
      ctx.fillRect(0, 0, 420, 280);
      ctx.fillStyle = "#d4534a";
      ctx.beginPath(); ctx.ellipse(220, 140, 48, 32, 0.4, 0, Math.PI * 2); ctx.fill();
    }
    return canvas.toDataURL("image/png");
  }

  analyzeBtn.addEventListener("click", function () {
    if (!currentImage) return;
    analyzeBtn.disabled = true;
    setLoading(aiResult, "Анализируем фото...");
    var image = new Image();
    image.onload = function () {
      var text = describeImage(image);
      aiResult.innerHTML =
        '<div class="ai-answer"><b>🩺 Результат анализа</b><p>' + text + "</p></div>" +
        '<div class="warn-note">⚠️ Это не заменяет консультацию ветеринара. При серьёзных симптомах обратитесь к специалисту.</div>';
      analyzeBtn.disabled = false;
    };
    image.onerror = function () {
      setError(aiResult, "Что-то пошло не так. Попробуйте другое фото.");
      analyzeBtn.disabled = false;
    };
    image.src = currentImage;
  });

  function describeImage(image) {
    var canvas = document.createElement("canvas");
    var size = 48;
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0, size, size);
    var pixels = ctx.getImageData(0, 0, size, size).data;
    var count = size * size;
    var r = 0, g = 0, b = 0, bright = 0;
    for (var i = 0; i < pixels.length; i += 4) {
      r += pixels[i];
      g += pixels[i + 1];
      b += pixels[i + 2];
      bright += (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
    }
    r /= count; g /= count; b /= count; bright /= count;
    var red = r - (g + b) / 2;
    if (bright < 45) {
      return "Кадр очень тёмный, детали почти не видны. Снимите питомца при дневном свете, без вспышки в упор, и загрузите фото ещё раз. Пока по снимку нельзя судить о состоянии.";
    }
    if (red > 28) {
      return "На фото заметна красноватая область. Такое бывает при раздражении кожи, воспалении или просто из-за освещения. Понаблюдайте сутки: если покраснение растёт, питомец чешется или вялый — лучше показать его ветеринару.";
    }
    if (bright > 185 && r > 200 && g > 190) {
      return "Кадр очень светлый, похоже на зубы или светлую шерсть при сильном свете. Если это зубы, налёт и запах изо рта — повод для осмотра. Если это шерсть, снимок выглядит ровным, срочного повода по фото не видно.";
    }
    return "По цвету и яркости кадр выглядит спокойным: сильного покраснения не видно. Это только оценка снимка, не осмотр. Если питомец отказывается от еды, чешется или ведёт себя необычно — обратитесь к ветеринару.";
  }

  var form = document.getElementById("leadForm");
  var nameInput = document.getElementById("leadName");
  var emailInput = document.getElementById("leadEmail");
  var breedInput = document.getElementById("leadBreed");
  var nameError = document.getElementById("leadNameError");
  var emailError = document.getElementById("leadEmailError");

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var name = nameInput.value.trim();
    var email = emailInput.value.trim();
    var breed = breedInput.value.trim();
    var nameOk = name.length >= 2;
    var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    nameInput.classList.toggle("invalid", !nameOk);
    emailInput.classList.toggle("invalid", !emailOk);
    nameError.classList.toggle("hidden", nameOk);
    emailError.classList.toggle("hidden", emailOk);
    if (!nameOk || !emailOk) return;
    var leads = [];
    try { leads = JSON.parse(localStorage.getItem("petlife-landing-leads") || "[]"); } catch (e) { leads = []; }
    leads.push({ name: name, email: email, breed: breed, at: new Date().toISOString() });
    localStorage.setItem("petlife-landing-leads", JSON.stringify(leads));
    var pet = breed || "любимец";
    document.getElementById("leadCard").innerHTML =
      '<div class="success-box"><div class="s-ico">🐾</div>' +
      "<h3>Спасибо, " + escapeHtml(name) + "!</h3>" +
      "<p>Мы свяжемся с вами по адресу " + escapeHtml(email) + ". Ваш питомец (" + escapeHtml(pet) + ") получит бесплатный Premium на месяц при запуске!</p></div>";
  });

  var modal = document.getElementById("modal");
  var modalTitle = document.getElementById("modalTitle");
  var modalBody = document.getElementById("modalBody");
  var pages = {
    privacy: {
      title: "Политика конфиденциальности",
      html: "<p>Эта страница — демо. Заявка с именем и email сохраняется только в вашем браузере (localStorage) и никуда не отправляется.</p><p>Фото для анализа не загружается на сервер: разбор считается на вашем устройстве. Погода запрашивается у Open-Meteo по названию города.</p>"
    },
    contacts: {
      title: "Контакты",
      html: "<p>PetLife — студенческий стартап-проект.</p><p>По вопросам демо: напишите команде проекта на защите или на почту, которую укажете в презентации.</p><p>Рабочий кабинет со всеми разделами запускается отдельно из папки <b>petlife-mvp</b>.</p>"
    }
  };

  document.querySelectorAll("[data-modal]").forEach(function (button) {
    button.addEventListener("click", function () {
      var page = pages[button.getAttribute("data-modal")];
      modalTitle.textContent = page.title;
      modalBody.innerHTML = page.html;
      modal.classList.remove("hidden");
      document.body.classList.add("no-scroll");
    });
  });

  modal.addEventListener("click", function (event) {
    if (event.target.hasAttribute("data-close")) closeModal();
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeModal();
  });

  function closeModal() {
    modal.classList.add("hidden");
    document.body.classList.remove("no-scroll");
  }

  document.querySelectorAll("[data-social]").forEach(function (button) {
    button.addEventListener("click", function () {
      toast(button.getAttribute("data-social") + " появится после запуска");
    });
  });

  function toast(text) {
    var node = document.createElement("div");
    node.className = "toast";
    node.textContent = text;
    document.getElementById("toasts").appendChild(node);
    setTimeout(function () { node.remove(); }, 2400);
  }
})();
