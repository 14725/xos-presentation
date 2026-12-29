// XOS 宣传页脚本（自 index.html 内联脚本迁出）

// ---- 关闭/开启 scroll-snap（原有逻辑） ----
const hero = document.querySelector(".fadeout");
const content = document.querySelector(".content");
let timer_id = null;
const io = new IntersectionObserver(
    ([entry]) => {
        if (
            timer_id ||
            !entry.isIntersecting ||
            entry.intersectionRatio < 0.1
        ) {
            document.documentElement.classList.add("no-snap");
        } else {
            document.documentElement.classList.remove("no-snap");
        }
        console.log(entry);
    },
    { threshold: [0, 0.099, 0.101, 1] },
);

io.observe(hero);

// ---- 高亮条：同时覆盖多个可见 section 的对应链接，并自动滚动 nav ----
(function () {
    const nav = document.querySelector("body>nav");
    const track = nav.querySelector(".track");
    const highlighter = track.querySelector(".highlighter");
    const sections = Array.from(document.querySelectorAll(".content section"));
    const links = Array.from(track.querySelectorAll("a"));

    let ticking = false;

    function update() {
        ticking = false;
        const vh = window.innerHeight;
        const trackRect = track.getBoundingClientRect();

        let minL = Infinity;
        let maxR = -Infinity;
        let hasVisible = false;

        for (let i = 0; i < sections.length; i++) {
            const rect = sections[i].getBoundingClientRect();
            const start = Math.max(0, Math.min(1, -rect.top / rect.height));
            const end = Math.max(0, Math.min(1, (vh - rect.top) / rect.height));
            if (end <= start) continue;

            const link = links[i];
            if (!link) continue;

            const linkRect = link.getBoundingClientRect();
            const linkLeft = linkRect.left - trackRect.left;
            const linkWidth = linkRect.width;

            const l = linkLeft + start * linkWidth;
            const r = linkLeft + end * linkWidth;

            if (l < minL) minL = l;
            if (r > maxR) maxR = r;
            hasVisible = true;
        }

        if (!hasVisible) {
            highlighter.style.opacity = "0";
            return;
        }

        const left = minL;
        const width = Math.max(2, maxR - minL);

        highlighter.style.left = left + "px";
        highlighter.style.width = width + "px";
        highlighter.style.opacity = "1";

        // 自动横向滚动 nav，使高亮区域可见
        if (nav.scrollWidth > nav.clientWidth) {
            const padding = 0;
            const scrollLeft = nav.scrollLeft;
            const clientWidth = nav.clientWidth;
            let target = scrollLeft;

            if (left < scrollLeft + padding) {
                target = Math.max(0, left - padding);
            } else if (left + width > scrollLeft + clientWidth - padding) {
                target = Math.min(
                    nav.scrollWidth - clientWidth,
                    left + width - clientWidth + padding,
                );
            }

            if (Math.abs(target - scrollLeft) > 1) {
                nav.scrollLeft = target;
            }
        }
    }

    let last_scrollTop = 0;
    let last_time = 0;
    let target_ele = null;
    let last_speed = 0;
    function doWinScroll() {
        try {
            const root = document.documentElement;

            const cur_time = performance.now();
            const delta_time = cur_time - last_time;

            // 避免异常帧间隔导致速度测量失真
            if (delta_time <= 0 || delta_time > 1000) {
                last_time = cur_time;
                timer_id = requestAnimationFrame(doWinScroll);
                return;
            }

            // 1. 测量实际位置与虚拟位置之间的偏差
            const error = root.scrollTop - last_scrollTop;

            // 2. HiDPI 自适应死区
            const q = 1 / (window.devicePixelRatio || 1);
            const deadzone = q * 2;

            // 3. 将位置偏差转换为速度
            let speed =
                Math.abs(error) <= deadzone ? 0 : (error / delta_time) * 1000;

            // 4. 目标位置产生的弹簧力
            const resu =
                nav.getBoundingClientRect().bottom -
                target_ele.getBoundingClientRect().top;

            const dt = delta_time / 1000;

            const acc = resu * 500 * dt;

            // 5. 弹簧力与阻尼
            speed -= acc + speed * 0.1;

            // 6. 速度限制
            speed = Math.tanh(speed / 4000) * 4000;

            // 7. 更新内部浮点位置
            last_scrollTop += speed * dt;

            // 8. 写入浏览器
            root.scrollTop = last_scrollTop;

            last_time = cur_time;

            console.log(speed);

            // 9. 判断动画是否继续
            if (
                (root.scrollTop !== 0 || target_ele.id !== "hero") &&
                (Math.abs(resu) > 2)
            ) {
                timer_id = requestAnimationFrame(doWinScroll);
            } else {
                timer_id = null;

                if (target_ele.id === "hero") {
                    root.classList.remove("no-snap");
                }
            }
        } catch (e) {
            timer_id = null;
            throw e;
        }
    }

    function clickScroll(event) {
        if (event.detail === 0) return;
        let anchor = event.target.closest("a");
        if (!anchor) return;
        let target_id = anchor.hash;
        if (!target_id) return;
        if (nav.getBoundingClientRect().top > 2) return; // 样式表不对
        // 处理 Snap 攒下来的神秘动能
        document.documentElement.scrollTop = document.documentElement.scrollTop;
        document.documentElement.classList.add("no-snap");
        target_id = target_id.replace("#", "");
        let ele = document.getElementById(target_id);
        if (!ele) return;
        event.preventDefault();
        target_ele = ele;
        target_ele.focus({
            preventScroll: true,
        });
        if (timer_id === null) {
            last_speed = 0;
            last_time = 0;
            last_scrollTop = document.documentElement.scrollTop;
            timer_id = requestAnimationFrame(doWinScroll);
        }
    }
    if (
        !(
            window.matchMedia &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
        )
    )
        document.body.addEventListener("click", clickScroll);
    function onScroll() {
        if (!ticking) {
            ticking = true;
            requestAnimationFrame(update);
        }
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    update();
})();
for(let i of document.querySelector(".track").childNodes)
    if(i.nodeType == 3) i.remove()