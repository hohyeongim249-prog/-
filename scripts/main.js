// Total Export HUD - Mindustry v8: 캠페인 행성 전체 수출량 (자원별, 접기/펴기)
let rates = {};       // 자원별 현재 수출률 (개/초)
let order = [];       // 수출 중인 자원 (수출률 내림차순)
let collapsed = false;

function currentPlanet(){
    const s = Vars.state.rules.sector;
    return s != null ? s.planet : null;
}
function planetForUI(){
    let p = currentPlanet();
    if(p == null){
        try{ p = Vars.ui.planet.state.planet; }catch(e){}
    }
    return p;
}

function refresh(planet){
    const r = {};
    if(planet != null){
        planet.sectors.each(sec => {
            if(!sec.hasBase()) return;
            const info = sec.info;
            Vars.content.items().each(item => {
                const v = info.getExport(item);
                if(v > 0) r[item.name] = (r[item.name] || 0) + v;
            });
        });
    }
    rates = r;
    order = Object.keys(r).sort((a, b) => r[b] - r[a]);
}

function sumRate(){
    let s = 0;
    for(let k in rates) s += rates[k];
    return s;
}

Events.run(Trigger.update, () => {
    if(!Vars.state.isGame()) return;
    refresh(planetForUI());
});

// 같은 행성의 다른 모든 기지 섹터의 발사 목적지를 "지금 플레이 중인 섹터"로 설정
// (섹터별 목적지는 SectorInfo.destination에 저장되므로 저장된 섹터도 바꿀 수 있음)
function sendAllHere(){
    const here = Vars.state.rules.sector;
    if(here == null){
        Vars.ui.showInfoToast("캠페인에서만 사용할 수 있어요", 3);
        return;
    }
    let n = 0;
    here.planet.sectors.each(sec => {
        if(sec === here || !sec.hasBase()) return;
        try{
            sec.info.destination = here;
            try{ sec.saveInfo(); }catch(e){}
            n++;
        }catch(e){
            Log.err("total-export: " + e);
        }
    });
    Vars.ui.showInfoToast(n > 0
        ? "다른 지역의 수출 목적지 >" + here.name()
        : "설정할 다른 기지 섹터가 없어요", 4);
}

function buildPanel(t, visible){
    t.name = "total-export";
    // UI 위치: 미니맵/좌표 표시의 왼쪽 (실제 미니맵 크기를 읽어 계산 → 모바일/PC 공통)
    // 미니맵 요소를 못 찾으면 화면 비율로 대체. 여백은 Scl 배율이 곱해져서 나눠줌.
    const sc = Scl.scl(1);
    t.top().left();
    t.marginLeft(Core.graphics.getWidth() * 0.668 / sc);
    t.marginTop(Core.graphics.getHeight() * 0.136 / sc);
    let lastL = -1, lastT = -1;
    const tmp = new Vec2();
    t.update(() => {
        try{
            // "minimap/position"은 화면 전체 크기 테이블이라 못 씀 → 안쪽 "minimap" 요소를 직접 찾음
            const mm = Vars.ui.hudGroup.find("minimap");
            if(mm == null || mm.getWidth() <= 0 || !mm.visible) return;
            tmp.set(0, 0);
            mm.localToStageCoordinates(tmp);
            const l = Math.round(tmp.x - 50 * sc);                       // 미니맵 왼쪽 가장자리 - 버튼 폭
            const tp = Math.round(Core.scene.getHeight() - tmp.y + 22 * sc); // 미니맵 아래 + 좌표 줄 높이
            if(l < 0 || tp < 0 || (l === lastL && tp === lastT)) return;
            lastL = l; lastT = tp;
            t.marginLeft(l / sc);
            t.marginTop(tp / sc);
            t.invalidate();
        }catch(e){}
    });
    t.visibility = visible;
    t.table(Styles.black3, cons(c => {
        c.margin(4);
        // 항상 보이는 버튼 줄: [수출 -/+] [↓]  (별도 서브 테이블이라 본문 폭에 영향받지 않음)
        c.table(cons(h => {
            h.button("수출", Styles.flatt, run(() => { collapsed = !collapsed; }))
                .height(28).update(cons(b => b.setText(collapsed ? "수출 +" : "수출 -")));
            // 다른 섹터 수출 → 지금 섹터로
            h.button(Icon.downOpen, Styles.flati, run(() => sendAllHere())).size(28);
        })).left().row();

        const body = new Table();
        c.add(body).left().row();
        let key = null;
        c.update(() => {
            const k = (collapsed ? "c:" : "o:") + order.join(",");
            if(k === key) return;
            key = k;
            body.clear();
            if(collapsed) return;   // 닫힘: 총 수출량 포함 전부 숨김
            body.margin(2);
            body.label(prov(() => "총 수출: " + Math.round(sumRate() * 60) + "/분"))
                .style(Styles.outlineLabel).left().colspan(2).row();
            order.forEach(name => {
                const item = Vars.content.getByName(ContentType.item, name);
                if(item == null) return;
                body.image(item.uiIcon).size(16).left().padRight(4);
                body.label(prov(() => Math.round((rates[name] || 0) * 60) + "/분"))
                    .style(Styles.outlineLabel).left().row();
            });
        });
    }));
}

Events.on(ClientLoadEvent, () => {
    Vars.ui.hudGroup.fill(cons(t => buildPanel(t, () =>
        Vars.ui.hudfrag.shown && Vars.state.isGame() && currentPlanet() != null)));
    try{
        Vars.ui.planet.fill(cons(t => buildPanel(t, () => Vars.ui.planet.isShown())));
    }catch(e){
        Log.err("total-export: planet dialog overlay failed: " + e);
    }
});
