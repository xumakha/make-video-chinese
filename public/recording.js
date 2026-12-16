// A single uninterrupted take. The microphone is only opened by the record button.
function createRecorder() {
  const takes = config.takes ?? (config.takes = []);
  const select = $("take"),
    review = $("review"),
    bar = $("recordBar");
  let active,
    player,
    stream,
    capture,
    animation,
    startedAt,
    busy = false,
    recording = false;
  const lockable = document.querySelectorAll(
    "header,.editor,#settings,.controls",
  );
  function fill(selected) {
    select.replaceChildren(
      ...takes.map((t) => new Option(t.name + " · " + clock(t.seconds), t.id)),
    );
    if (takes.some((t) => t.id === selected)) select.value = selected;
  }
  fill(config.take);
  function unload() {
    for (const element of [review, player]) {
      if (!element) continue;
      element.pause();
      element.removeAttribute("src");
      element.load();
    }
    active = player = null;
  }
  function update() {
    const enabled = on("useRecording");
    $("ttsControls").hidden = enabled;
    $("micControls").hidden = !enabled;
    $("takePanel").hidden = !takes.length;
    const next = enabled ? takes.find((t) => t.id === select.value) : null;
    if (active?.id !== next?.id) {
      unload();
      if (next) {
        active = next;
        review.src = "/recordings/" + next.id;
        player = new Audio(review.src);
      }
    }
    $("micStatus").textContent = !next
      ? "Bản thu chỉ lưu trên máy này."
      : next.seconds > scrollDuration()
        ? "Bản thu dài hơn phần chữ. Video sẽ giữ dòng cuối đến khi hết giọng."
        : "Bản thu phát từ đầu video. Tốc độ cuộn giữ nguyên.";
  }
  review.onplay = () => {
    if (playing) stop(review);
  };
  action("deleteTake", async () => {
    if (!active || !confirm("Xóa vĩnh viễn bản thu đang chọn trên máy?"))
      return;
    const id = active.id;
    stop();
    unload();
    try {
      await request("delete-recording", { id });
      takes.splice(
        takes.findIndex((t) => t.id === id),
        1,
      );
      fill();
    } finally {
      rebuild();
    }
  });
  function release() {
    for (const track of stream?.getTracks() || []) track.stop();
    stream = null;
    cancelAnimationFrame(animation);
    bg?.pause?.();
    recording = false;
  }
  function lock(locked) {
    busy = locked;
    for (const el of lockable) el.inert = locked;
    document.querySelector(".controls").hidden = locked;
    bar.hidden = !locked;
    $("record").hidden = locked;
    $("micControls").firstElementChild.textContent = locked
      ? "Bấm Dừng và lưu dưới khung hình khi bạn đọc xong."
      : "Bấm Ghi âm rồi đọc theo chữ chạy. Nhạc nền sẽ tắt trong lúc thu.";
  }
  function controls(saving) {
    $("stopRecording").disabled = saving;
    $("cancelRecording").disabled = saving;
  }
  function finish(save) {
    if (!recording) return;
    recording = false;
    controls(true);
    $("recordClock").textContent = save ? "Đang lưu…" : "Đã hủy";
    const current = capture;
    current.saveTake = save;
    if (current.state !== "inactive") current.stop();
    release();
  }
  function drawRecording() {
    if (!recording) return;
    const elapsed = (performance.now() - startedAt) / 1000;
    $("recordClock").textContent = clock(elapsed);
    draw(elapsed);
    if (elapsed >= 7199) {
      finish(true);
      return;
    }
    animation = requestAnimationFrame(drawRecording);
  }
  $("stopRecording").onclick = () => finish(true);

  window.addEventListener("beforeunload", (event) => {
    if (busy) {
      event.preventDefault();
      event.returnValue = false;
    }
  });
  action("record", async () => {
    if (busy) return;
    stop();
    ensure(true);
    lock(true);
    controls(true);
    $("recordClock").textContent = "Đang mở micro…";
    let cancelled = false;
    $("cancelRecording").disabled = false;
    $("cancelRecording").onclick = () => {
      if (recording) return finish(false);
      cancelled = true;
      lock(false);
      $("record").disabled = false;
    };
    try {
      const opened = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
        video: false,
      });
      if (cancelled) {
        opened.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = opened;
      controls(true);
      const chunks = [];
      const current = new MediaRecorder(stream, {
        mimeType: "audio/webm;codecs=opus",
      });
      capture = current;
      current.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      current.onerror = () => {
        current.failed = true;
        finish(false);
      };
      current.onstop = async () => {
        release();
        controls(true);
        try {
          if (current.failed)
            throw Error("Ghi âm bị gián đoạn. Vui lòng kiểm tra micro.");
          if (current.saveTake === false) return;
          $("recordClock").textContent = "Đang lưu…";
          const form = new FormData();
          form.append(
            "recording",
            new Blob(chunks, { type: "audio/webm" }),
            "take.webm",
          );
          const take = await (await request("recording", form)).json();
          take.name = "Bản thu " + new Date().toLocaleString("vi-VN");
          takes.unshift(take);
          fill(take.id);
          notify("Đã lưu bản thu. Bấm phát để xem video có giọng của bạn.");
        } catch (error) {
          notify(error.message);
        } finally {
          capture = null;
          lock(false);
          rebuild();
        }
      };
      position = 0;
      cover = false;
      if (bg?.play) {
        bg.currentTime = 0;
        await bg.play();
      }
      current.start(1000);
      startedAt = performance.now();
      recording = true;
      controls(false);
      drawRecording();
      $("stopRecording").focus({ preventScroll: true });
    } catch (error) {
      if (cancelled) return;
      release();
      lock(false);
      rebuild();
      throw Error(
        error.name === "NotAllowedError"
          ? "Hãy cho phép Hanzi Studio dùng micro trong cài đặt quyền riêng tư của máy."
          : error.name === "NotFoundError"
            ? "Không tìm thấy micro. Vui lòng kết nối micro rồi thử lại."
            : "Không mở được micro. Hãy kiểm tra thiết bị và thử lại.",
      );
    }
  });
  return {
    update,
    get recording() {
      return recording;
    },
    get player() {
      return player;
    },
    get active() {
      return active;
    },
  };
}
