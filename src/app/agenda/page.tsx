"use client";

import { useState, useEffect, useMemo } from "react";
import { RAGStore, subscribeToStore } from "@/lib/storage";
import { Event, EventType, Project } from "@/types/rag.types";
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  Clock, 
  Video, 
  MapPin, 
  ExternalLink, 
  Copy, 
  Trash2, 
  Check, 
  FolderKanban,
  Edit2
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { getEventTypeBadge } from "@/lib/utils";
import { 
  format, 
  addDays, 
  subDays, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  isSameDay, 
  isToday,
  startOfMonth,
  endOfMonth
} from "date-fns";
import { ptBR } from "date-fns/locale";

type CalendarView = "dia" | "3dias" | "semana" | "mes" | "agenda";

export default function AgendaPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [view, setView] = useState<CalendarView>("semana");
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>("ALL");

  // Event Edit / Create Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Partial<Event> | null>(null);

  const loadData = () => {
    setEvents(RAGStore.getEvents());
    setProjects(RAGStore.getProjects());
  };

  useEffect(() => {
    loadData();
    const unsub = subscribeToStore(loadData);
    return unsub;
  }, []);

  // Filtered events
  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      if (selectedTypeFilter === "ALL") return true;
      return e.type === selectedTypeFilter;
    });
  }, [events, selectedTypeFilter]);

  // Navigation handlers
  const handlePrev = () => {
    if (view === "dia") setCurrentDate(subDays(currentDate, 1));
    else if (view === "3dias") setCurrentDate(subDays(currentDate, 3));
    else if (view === "semana") setCurrentDate(subDays(currentDate, 7));
    else if (view === "mes") {
      const prevMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
      setCurrentDate(prevMonth);
    } else setCurrentDate(subDays(currentDate, 7));
  };

  const handleNext = () => {
    if (view === "dia") setCurrentDate(addDays(currentDate, 1));
    else if (view === "3dias") setCurrentDate(addDays(currentDate, 3));
    else if (view === "semana") setCurrentDate(addDays(currentDate, 7));
    else if (view === "mes") {
      const nextMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1);
      setCurrentDate(nextMonth);
    } else setCurrentDate(addDays(currentDate, 7));
  };

  const handleOpenNewEvent = (presetDate?: string) => {
    const d = presetDate || format(currentDate, "yyyy-MM-dd");
    setEditingEvent({
      title: "",
      type: "COMPROMISSO",
      startDate: d,
      endDate: d,
      startTime: "14:00",
      endTime: "15:00",
      projectId: projects[0]?.id || "",
    });
    setIsModalOpen(true);
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEvent || !editingEvent.title) return;

    RAGStore.saveEvent({
      id: editingEvent.id,
      title: editingEvent.title,
      description: editingEvent.description,
      type: editingEvent.type || "COMPROMISSO",
      startDate: editingEvent.startDate || format(currentDate, "yyyy-MM-dd"),
      endDate: editingEvent.endDate || editingEvent.startDate || format(currentDate, "yyyy-MM-dd"),
      startTime: editingEvent.startTime || "14:00",
      endTime: editingEvent.endTime || "15:00",
      location: editingEvent.location,
      link: editingEvent.link,
      projectId: editingEvent.projectId || undefined,
    });

    setIsModalOpen(false);
    setEditingEvent(null);
  };

  const handleDeleteEvent = (id: string) => {
    RAGStore.deleteEvent(id);
    setIsModalOpen(false);
    setEditingEvent(null);
  };

  const handleDuplicateEvent = (ev: Event) => {
    RAGStore.saveEvent({
      title: `${ev.title} (Cópia)`,
      description: ev.description,
      type: ev.type,
      startDate: ev.startDate,
      endDate: ev.endDate,
      startTime: ev.startTime,
      endTime: ev.endTime,
      location: ev.location,
      link: ev.link,
      projectId: ev.projectId,
    });
  };

  // Event types for badges/filters
  const eventTypes: { type: EventType; label: string }[] = [
    { type: "COMPROMISSO", label: "Compromisso" },
    { type: "REUNIAO", label: "Reunião" },
    { type: "TAREFA", label: "Tarefa" },
    { type: "LEMBRETE", label: "Lembrete" },
    { type: "ESTUDO", label: "Estudo" },
    { type: "PESSOAL", label: "Pessoal" },
    { type: "PROJETO", label: "Projeto" },
  ];

  return (
    <div className="space-y-6">
      {/* Top Header & View Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-6 h-6 text-indigo-400" />
            <h1 className="text-2xl font-bold text-white tracking-tight">Agenda</h1>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Planejamento temporal de compromissos, reuniões, foco e blocos de estudo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Switcher */}
          <div className="flex items-center rounded-xl bg-white/5 border border-white/10 p-1">
            {(["dia", "3dias", "semana", "mes", "agenda"] as CalendarView[]).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`px-3 py-1 text-xs font-semibold rounded-lg capitalize transition-all ${
                  view === v
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {v === "3dias" ? "3 Dias" : v}
              </button>
            ))}
          </div>

          <button
            onClick={() => handleOpenNewEvent()}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/25 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Evento</span>
          </button>
        </div>
      </div>

      {/* Date Navigator Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#11131b] border border-white/10 rounded-2xl p-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentDate(new Date())}
            className="px-3 py-1 text-xs font-medium rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 border border-white/10"
          >
            Hoje
          </button>
          <div className="flex items-center">
            <button
              onClick={handlePrev}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={handleNext}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
          <span className="text-sm font-bold text-white pl-2">
            {format(currentDate, "MMMM 'de' yyyy", { locale: ptBR }).replace(/^\w/, (c) =>
              c.toUpperCase()
            )}
          </span>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setSelectedTypeFilter("ALL")}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
              selectedTypeFilter === "ALL"
                ? "bg-white/10 border-white/20 text-white"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Todos
          </button>
          {eventTypes.map((t) => (
            <button
              key={t.type}
              onClick={() => setSelectedTypeFilter(t.type)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap ${
                selectedTypeFilter === t.type
                  ? "bg-indigo-500/20 border-indigo-500/40 text-indigo-300"
                  : "border-transparent text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Views */}
      {view === "agenda" && (
        /* Agenda / List View */
        <div className="space-y-3 font-mono">
          {filteredEvents.length === 0 ? (
            <div className="text-center py-16 rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-8 space-y-3">
              <span className="text-xs font-bold text-emerald-400 uppercase tracking-widest block">
                SEM EVENTOS // AGENDA LIVRE
              </span>
              <p className="text-xs text-[#8A8A8A] font-sans max-w-sm mx-auto">
                Sua agenda está limpa. Esse espaço acabou de ganhar 45 minutos de liberdade e foco profundo.
              </p>
              <button
                onClick={() => handleOpenNewEvent()}
                className="px-4 py-2 rounded-lg bg-[#111111] hover:bg-[#161616] text-[#F5F5F5] text-xs font-bold border border-[#1C1C1C]"
              >
                [ + CRIAR EVENTO ]
              </button>
            </div>
          ) : (
            filteredEvents
              .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.startTime.localeCompare(b.startTime))
              .map((ev) => {
                const badge = getEventTypeBadge(ev.type);
                const proj = projects.find((p) => p.id === ev.projectId);
                return (
                  <div
                    key={ev.id}
                    className="glass-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 group hover:border-white/20"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex flex-col items-center justify-center font-mono text-center shrink-0">
                        <span className="text-[10px] text-zinc-500 uppercase">
                          {format(new Date(`${ev.startDate}T12:00:00`), "MMM", { locale: ptBR })}
                        </span>
                        <span className="text-sm font-bold text-white leading-none">
                          {ev.startDate.split("-")[2]}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${badge.color}`}>
                            {badge.label}
                          </span>
                          <span className="text-xs font-mono text-zinc-400 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-indigo-400" />
                            {ev.startTime} – {ev.endTime}
                          </span>
                          {proj && (
                            <span className="text-xs text-zinc-400 flex items-center gap-1">
                              <FolderKanban className="w-3 h-3 text-purple-400" />
                              {proj.name}
                            </span>
                          )}
                        </div>

                        <h3 className="text-sm sm:text-base font-semibold text-white">{ev.title}</h3>
                        {ev.description && (
                          <p className="text-xs text-zinc-400">{ev.description}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <a
                        href={`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
                          ev.title
                        )}&dates=${ev.startDate.replace(/-/g, "")}T${ev.startTime.replace(":", "")}00/${(
                          ev.endDate || ev.startDate
                        ).replace(/-/g, "")}T${(ev.endTime || ev.startTime).replace(":", "")}00&details=${encodeURIComponent(
                          ev.description || ev.notes || "Agendado via R.A.G. Workspace"
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 py-1.5 rounded-xl bg-white/5 hover:bg-cyan-500/20 text-cyan-300 border border-white/10 font-mono text-[10px] font-bold transition-colors"
                        title="Adicionar ao Google Calendar"
                      >
                        + GCal
                      </a>
                      {ev.link && (
                        <a
                          href={ev.link}
                          target="_blank"
                          rel="noreferrer"
                          className="p-2 rounded-xl bg-white/5 hover:bg-cyan-500/20 text-cyan-300 border border-white/10 transition-colors"
                          title="Acessar Link"
                        >
                          <Video className="w-4 h-4" />
                        </a>
                      )}
                      <button
                        onClick={() => handleDuplicateEvent(ev)}
                        className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white border border-white/10 transition-colors"
                        title="Duplicar"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          setEditingEvent(ev);
                          setIsModalOpen(true);
                        }}
                        className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white border border-white/10 transition-colors"
                        title="Editar"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
          )}
        </div>
      )}

      {view === "mes" && (
        /* Month Grid */
        <div className="glass-card rounded-2xl p-4 overflow-x-auto">
          {/* Days of week header */}
          <div className="grid grid-cols-7 gap-1 text-center font-mono text-[11px] text-zinc-400 font-semibold mb-2">
            {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          {/* Month days */}
          <div className="grid grid-cols-7 gap-1.5 min-w-[700px]">
            {eachDayOfInterval({
              start: startOfWeek(startOfMonth(currentDate)),
              end: endOfWeek(endOfMonth(currentDate)),
            }).map((day) => {
              const dayStr = format(day, "yyyy-MM-dd");
              const isCurrentMonth = day.getMonth() === currentDate.getMonth();
              const dayEvents = filteredEvents.filter((e) => e.startDate === dayStr);

              return (
                <div
                  key={dayStr}
                  onClick={() => handleOpenNewEvent(dayStr)}
                  className={`min-h-[100px] p-1.5 rounded-xl border transition-all cursor-pointer ${
                    isToday(day)
                      ? "border-indigo-500/50 bg-indigo-950/20"
                      : isCurrentMonth
                      ? "border-white/5 bg-white/[0.02] hover:bg-white/[0.05]"
                      : "border-transparent bg-transparent opacity-30"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-semibold mb-1">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center font-mono ${
                        isToday(day) ? "bg-indigo-600 text-white font-bold" : "text-zinc-400"
                      }`}
                    >
                      {format(day, "d")}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="text-[10px] text-zinc-500 font-mono">
                        {dayEvents.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    {dayEvents.slice(0, 3).map((ev) => (
                      <div
                        key={ev.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingEvent(ev);
                          setIsModalOpen(true);
                        }}
                        className="text-[10px] p-1 rounded bg-indigo-500/20 border border-indigo-500/30 text-indigo-200 truncate hover:scale-102 transition-transform"
                      >
                        <span className="font-mono font-bold mr-1">{ev.startTime}</span>
                        {ev.title}
                      </div>
                    ))}
                    {dayEvents.length > 3 && (
                      <span className="text-[9px] text-zinc-500 block text-right">
                        +{dayEvents.length - 3} mais
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {(view === "semana" || view === "3dias" || view === "dia") && (
        /* Week / 3-Days / Day Column View */
        <div className="glass-card rounded-2xl p-4 overflow-x-auto">
          <div className="flex gap-2 min-w-[650px]">
            {eachDayOfInterval({
              start:
                view === "dia"
                  ? currentDate
                  : view === "3dias"
                  ? currentDate
                  : startOfWeek(currentDate),
              end:
                view === "dia"
                  ? currentDate
                  : view === "3dias"
                  ? addDays(currentDate, 2)
                  : endOfWeek(currentDate),
            }).map((day) => {
              const dayStr = format(day, "yyyy-MM-dd");
              const dayEvents = filteredEvents.filter((e) => e.startDate === dayStr);

              return (
                <div
                  key={dayStr}
                  className={`flex-1 min-w-[140px] rounded-xl border p-2.5 flex flex-col ${
                    isToday(day)
                      ? "border-indigo-500/40 bg-indigo-950/15"
                      : "border-white/5 bg-white/[0.02]"
                  }`}
                >
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/5">
                    <div>
                      <p className="text-[11px] font-semibold text-zinc-400 uppercase font-mono">
                        {format(day, "EEE", { locale: ptBR })}
                      </p>
                      <p className="text-lg font-bold text-white font-mono leading-none">
                        {format(day, "d")}
                      </p>
                    </div>
                    <button
                      onClick={() => handleOpenNewEvent(dayStr)}
                      className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white"
                      title="Adicionar evento neste dia"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-2 flex-1 min-h-[220px]">
                    {dayEvents.length === 0 ? (
                      <p className="text-[11px] text-zinc-600 italic py-4 text-center">Livre</p>
                    ) : (
                      dayEvents
                        .sort((a, b) => a.startTime.localeCompare(b.startTime))
                        .map((ev) => {
                          const badge = getEventTypeBadge(ev.type);
                          return (
                            <div
                              key={ev.id}
                              onClick={() => {
                                setEditingEvent(ev);
                                setIsModalOpen(true);
                              }}
                              className="p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/5 cursor-pointer transition-all space-y-1"
                            >
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="font-mono font-bold text-indigo-400">
                                  {ev.startTime}
                                </span>
                                <span className={`px-1.5 py-0.2 rounded-full border text-[9px] ${badge.color}`}>
                                  {badge.label}
                                </span>
                              </div>
                              <p className="text-xs font-medium text-white line-clamp-2 leading-tight">
                                {ev.title}
                              </p>
                            </div>
                          );
                        })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Event Create / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingEvent(null);
        }}
        title={editingEvent?.id ? "Editar Evento" : "Novo Evento na Agenda"}
        description="Configure data, horários, tipo e vínculo com projeto."
      >
        <form onSubmit={handleSaveEvent} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1">Título</label>
            <input
              type="text"
              required
              value={editingEvent?.title || ""}
              onChange={(e) => setEditingEvent({ ...editingEvent, title: e.target.value })}
              placeholder="Ex: Reunião com Diretoria"
              className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Tipo de Evento</label>
              <select
                value={editingEvent?.type || "COMPROMISSO"}
                onChange={(e) => setEditingEvent({ ...editingEvent, type: e.target.value as EventType })}
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                {eventTypes.map((t) => (
                  <option key={t.type} value={t.type}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Projeto Relacionado</label>
              <select
                value={editingEvent?.projectId || ""}
                onChange={(e) => setEditingEvent({ ...editingEvent, projectId: e.target.value || undefined })}
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="">Nenhum (Geral)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Data</label>
              <input
                type="date"
                required
                value={editingEvent?.startDate || format(currentDate, "yyyy-MM-dd")}
                onChange={(e) => setEditingEvent({ ...editingEvent, startDate: e.target.value, endDate: e.target.value })}
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-2 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Início</label>
              <input
                type="text"
                required
                value={editingEvent?.startTime || "14:00"}
                onChange={(e) => setEditingEvent({ ...editingEvent, startTime: e.target.value })}
                placeholder="14:00"
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-2 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Fim</label>
              <input
                type="text"
                required
                value={editingEvent?.endTime || "15:00"}
                onChange={(e) => setEditingEvent({ ...editingEvent, endTime: e.target.value })}
                placeholder="15:00"
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-2 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Localização / Plataforma</label>
              <input
                type="text"
                value={editingEvent?.location || ""}
                onChange={(e) => setEditingEvent({ ...editingEvent, location: e.target.value })}
                placeholder="Ex: Google Meet, Discord, Sala 02"
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Link de Vídeo / Chamada</label>
              <input
                type="text"
                value={editingEvent?.link || ""}
                onChange={(e) => setEditingEvent({ ...editingEvent, link: e.target.value })}
                placeholder="https://meet.google.com/..."
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1">Participantes (separados por vírgula)</label>
            <input
              type="text"
              value={editingEvent?.participants?.join(", ") || ""}
              onChange={(e) => setEditingEvent({ ...editingEvent, participants: e.target.value.split(",").map(p => p.trim()).filter(Boolean) })}
              placeholder="Ex: ramon@rag.os, diretoria@gooagro.io, equipe@techfix.app"
              className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1">Descrição / Notas / Pauta</label>
            <textarea
              rows={2}
              value={editingEvent?.description || ""}
              onChange={(e) => setEditingEvent({ ...editingEvent, description: e.target.value })}
              placeholder="Notas rápidas sobre os tópicos da conversa e itens a tratar..."
              className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-white/10">
            {editingEvent?.id ? (
              <button
                type="button"
                onClick={() => handleDeleteEvent(editingEvent.id!)}
                className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir
              </button>
            ) : <div />}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-3 py-1.5 text-xs text-zinc-400 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30"
              >
                Salvar Evento
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
