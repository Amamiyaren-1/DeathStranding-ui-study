/* User marks live in ground coordinates. The cursor and the route being edited are independent. */
(() => {
  "use strict";
  const map = window.RidgeMap;
  const land = window.RidgeLand;
  const preset = map.profile;
  const siteGround = Object.fromEntries(Object.keys(map.sites).map(id=>[id,map.siteGround(id)]));
  const landmarkStops = [
    {kind:"outpost", index:0, label:"谷底前哨"},
    {kind:"summit", index:preset.peakIndex, label:"垭口"},
    {kind:"relay", index:preset.points.length-1, label:"中继站"}
  ];
  const south=map.southProfile;
  const southStops=[
    {kind:"outpost",index:0,label:"冰碛料场"},
    {kind:"bridge",index:map.bridgeIndex,label:"南谷桥"},
    {kind:"outpost",index:south.points.length-1,label:"转运站"},
  ];
  function codeFor(index) {
    let result = "";
    for (let n=index+1; n>0; n=Math.floor((n-1)/26)) {
      result = String.fromCharCode(65+(n-1)%26)+result;
    }
    return result;
  }
  function pointName(group,index) {
    return group.nodes.length===1 && !group.route ? group.code : group.code+(index+1);
  }

  function create() {
    let groups = [];
    let focus = {site:"station",ground:siteGround.station};
    let editing = null, insertAfter = null;
    let nextGroup = 2, nextNode = 1;
    let history = [];
    const groupById = id => groups.find(g=>g.id===id);
    function remember() {
      history.push({groups,focus,editing,insertAfter,nextGroup,nextNode});
    }
    function replace(group,nodes,route) {
      const path = nodes.length>1 ? map.measureRoute(nodes.map(n=>n.ground)) : null;
      const updated = {...group,nodes,route,path};
      groups = groups.map(g=>g.id===group.id ? updated : g);
      return updated;
    }
    function newGroup() {
      const group = {id:nextGroup, code:codeFor(nextGroup++), nodes:[], route:false, path:null};
      groups = [...groups,group];
      return group;
    }
    function chooseNode(group,node) {
      focus = {group:group.id,node:node.id,ground:node.ground};
      if (group.id===editing) insertAfter = node.id;
    }
    function append(group,ground,route) {
      const nodes = group.nodes.slice();
      const node = {id:nextNode++,ground};
      const at = nodes.findIndex(n=>n.id===insertAfter);
      nodes.splice(at<0 ? nodes.length : at+1,0,node);
      chooseNode(replace(group,nodes,route),node);
    }
    function point(ground) {
      focus = {ground};
    }
    function add(ground=focus.ground) {
      const group = groupById(editing);
      const previous = group?.nodes.find(n=>n.id===insertAfter);
      if (previous && Math.hypot(previous.ground[0]-ground[0],previous.ground[1]-ground[1])<1e-6) {
        chooseNode(group,previous);
        return;
      }
      remember();
      append(group || newGroup(),ground,!!group);
    }
    function start() {
      if (editing!==null) return;
      history=[];
      remember();
      const group = groupById(focus.group) || newGroup();
      editing = group.id;
      insertAfter = focus.node || null;
      if (group.nodes.length) replace(group,group.nodes,true);
      else append(group,focus.ground,true);
    }
    function finish() {
      let group = groupById(editing);
      if (!group) return;
      if (!focus.node && group.nodes.length) {
        add(focus.ground);
        group = groupById(editing);
      }
      if (!group.nodes.length) groups = groups.filter(g=>g.id!==group.id);
      else if (group.nodes.length===1) replace(group,group.nodes,false);
      editing = null;
      insertAfter = null;
      history = [];
    }
    function remove() {
      const group = groupById(focus.group);
      if (!group) return;
      remember();
      const i = group.nodes.findIndex(n=>n.id===focus.node);
      const nodes = group.nodes.filter(n=>n.id!==focus.node);
      if (nodes.length) {
        const changed = replace(group,nodes,editing===group.id || nodes.length>1);
        chooseNode(changed,nodes[Math.max(0,i-1)]);
      } else {
        if (editing===group.id) replace(group,[],true);
        else groups=groups.filter(g=>g.id!==group.id);
        insertAfter=null;
        point(focus.ground);
      }
    }
    function undo() {
      if (!history.length) return;
      ({groups,focus,editing,insertAfter,nextGroup,nextNode}=history.pop());
    }
    function mark(groupId,nodeId) {
      const group=groupById(groupId), node=group?.nodes.find(n=>n.id===nodeId);
      if (!node) return;
      if (editing!==null && editing!==groupId) add(node.ground);
      else chooseNode(group,node);
    }
    function site(id) {
      if (editing!==null) {
        const active=groupById(editing);
        if (!focus.node && active.nodes.length) chooseNode(active,active.nodes.at(-1));
        finish();
      }
      focus={site:id,ground:siteGround[id]};
    }
    function hitRoute(x,y,radius) {
      let target=null, best=radius*radius;
      for (const group of groups) {
        if (!group.path) continue;
        const {points,nodeIndices}=group.path;
        let hit=null;
        for (const p of points) {
          if (!p.visible) continue;
          const d=(x-p.x)**2+(y-p.y)**2;
          if (d<best) {best=d;hit=p;}
        }
        if (hit) {
          const closest=nodeIndices.reduce((a,b)=>Math.abs(points[a].distance-hit.distance) <
            Math.abs(points[b].distance-hit.distance) ? a : b);
          target={group:group.id,node:group.nodes[nodeIndices.indexOf(closest)].id};
        }
      }
      return target;
    }
    function face() {
      const ground=focus.ground;
      const base={ground,anchor:land.project(...ground),elevation:land.heightAt(...ground)};
      if (focus.site) {
        const id=focus.site;
        return {...base,key:id,kind:id==="station"?"station":"route",site:id,...map.sites[id],
          profile:id==="transfer"?south:preset,stops:id==="transfer"?southStops:landmarkStops};
      }
      const group=groupById(focus.group ?? editing);
      const index=group?.nodes.findIndex(n=>n.id===focus.node) ?? -1;
      const marked=index>=0;
      const label=marked ? pointName(group,index) : "";
      return {...base, key:marked ? "pin-"+focus.node : "ground", kind:group?.path?"custom":"point",
        name:marked ? "定制标记点" : "地图位置", code:label, group:group?.id, nodeId:focus.node,
        profile:group?.path, active:index, stops:group?.path ? group.path.nodeIndices.map((p,i)=>
          ({index:p,label:pointName(group,i),nodeId:group.nodes[i].id,kind:"waypoint"})) : []};
    }
    return {get groups(){return groups;},get focus(){return focus;},get editing(){return editing;},
      get insertion(){return groupById(editing)?.nodes.find(n=>n.id===insertAfter);},
      get canUndo(){return history.length>0;},start,finish,point,add,remove,undo,site,mark,hitRoute,face,pointName,siteGround};
  }
  window.RidgePlanner = {create};
})();
