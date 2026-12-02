<script setup lang="ts">
defineOptions({ name: 'ClientExplore' })

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

import { useToast } from 'primevue/usetoast'
import DataView from 'primevue/dataview'
import InputText from 'primevue/inputtext'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import Button from 'primevue/button'
import ToggleButton from 'primevue/togglebutton'

import { useListingStore } from '@/stores/listing'
import { useUserStore } from '@/stores/user'
import type ListingInterface from '@/domain/listing/types/ListingInterface'
import type ListingCategoriesResInterface from '@/domain/listing/types/res/ListingCategoriesResInterface'
import type { ListingCategoryNodeInterface } from '@/domain/listing/types/res/ListingCategoriesResInterface'

const DEFAULT_STATUS = 'ACTIVE'
const SEARCH_DEBOUNCE_MS = 400
const PAGE_SIZE = 12

const toast = useToast()
const router = useRouter()
const listingStore = useListingStore()
const userStore = useUserStore()

const typeOptions = [
  { label: 'Venda', value: 'SELL' },
  { label: 'Doação', value: 'DONATE' },
]
const conditionOptions = [
  { label: 'Novo', value: 'NEW' },
  { label: 'Usado', value: 'USED' },
]
const baseStatusOptions = [
  { label: 'Ativos', value: 'ACTIVE' },
  { label: 'Vendidos', value: 'SOLD' },
]

const STATUS_META: Record<string, { label: string; severity: 'success' | 'secondary' }> = {
  ACTIVE: { label: 'Ativo', severity: 'success' },
  SOLD: { label: 'Vendido', severity: 'secondary' },
  INACTIVE: { label: 'Inativo', severity: 'secondary' },
}
const TYPE_LABEL: Record<string, string> = { SELL: 'Venda', DONATE: 'Doação' }
const CONDITION_LABEL: Record<string, string> = { NEW: 'Novo', USED: 'Usado' }

function statusMeta(status: string): { label: string; severity: 'success' | 'secondary' } {
  return STATUS_META[status] ?? { label: status, severity: 'secondary' }
}
function typeLabel(type: string): string {
  return TYPE_LABEL[type] ?? type
}
function conditionLabel(condition: string): string {
  return CONDITION_LABEL[condition] ?? condition
}

const currencyFormatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
function formatPrice(listing: Pick<ListingInterface, 'price' | 'type'>): string {
  if (listing.type === 'DONATE') return 'Doação'
  return currencyFormatter.format(Number(listing.price))
}

function coverImage(listing: ListingInterface): string | undefined {
  return listing.images[0]?.url
}

// ---- Filtros ----------------------------------------------------------------

const search = ref('')
const typeFilter = ref<string | null>(null)
const conditionFilter = ref<string | null>(null)
const statusFilter = ref<string>(DEFAULT_STATUS)
const onlyMine = ref(false)

// Anúncios inativos só aparecem para o próprio dono, na visão "Meus anúncios".
const statusOptions = computed(() =>
  onlyMine.value
    ? [...baseStatusOptions, { label: 'Inativos', value: 'INACTIVE' }]
    : baseStatusOptions,
)
const selectedParentId = ref<string | null>(null)
const selectedChildId = ref<string | null>(null)

const hasActiveFilters = computed(
  () =>
    !!search.value.trim() ||
    !!typeFilter.value ||
    !!conditionFilter.value ||
    statusFilter.value !== DEFAULT_STATUS ||
    onlyMine.value ||
    !!selectedParentId.value,
)

function clearFilters(): void {
  search.value = ''
  typeFilter.value = null
  conditionFilter.value = null
  statusFilter.value = DEFAULT_STATUS
  onlyMine.value = false
  selectedParentId.value = null
  selectedChildId.value = null
}

// ---- Categorias -------------------------------------------------------------

const categories = ref<ListingCategoryNodeInterface[]>([])
const categoriesLoading = ref(false)

const rootCategories = computed(() => categories.value.filter((category) => !category.parentId))
const selectedParent = computed(
  () => rootCategories.value.find((category) => category.id === selectedParentId.value) ?? null,
)
const subCategories = computed(() => selectedParent.value?.children ?? [])

// A API filtra por uma única categoria (igualdade). Ao escolher uma categoria
// principal sem subcategoria, buscamos ela e as filhas e juntamos o resultado.
const activeCategoryIds = computed<(string | undefined)[]>(() => {
  if (selectedChildId.value) return [selectedChildId.value]
  if (selectedParent.value) {
    return [selectedParent.value.id, ...subCategories.value.map((category) => category.id)]
  }
  return [undefined]
})

function selectParent(id: string | null): void {
  selectedParentId.value = id
  selectedChildId.value = null
}

function selectChild(id: string | null): void {
  selectedChildId.value = id
}

async function fetchCategories(): Promise<void> {
  categoriesLoading.value = true
  try {
    const data = (await listingStore.actFindAllCategories()) as ListingCategoriesResInterface
    categories.value = data.categories ?? []
  } catch {
    toast.add({
      severity: 'error',
      summary: 'Erro ao carregar categorias',
      detail: 'Não foi possível carregar as categorias.',
      life: 3000,
    })
  } finally {
    categoriesLoading.value = false
  }
}

// ---- Listagem ---------------------------------------------------------------

const listings = ref<ListingInterface[]>([])
const loading = ref(false)
const first = ref(0)
const recommendedListings = ref<ListingInterface[]>([])
const recommendationsLoading = ref(false)
const recommendationsFallback = ref(false)

let lastRequestId = 0

async function fetchListings(): Promise<void> {
  const requestId = ++lastRequestId
  loading.value = true

  try {
    const term = search.value.trim()
    const responses = await Promise.all(
      activeCategoryIds.value.map((categoryId) =>
        listingStore.actFindPublicListings({
          categoryId,
          sellerId: onlyMine.value ? userStore.user?.id : undefined,
          type: typeFilter.value ?? undefined,
          condition: conditionFilter.value ?? undefined,
          status: statusFilter.value,
          search: term || undefined,
        }),
      ),
    )

    if (requestId !== lastRequestId) return

    const unique = new Map<string, ListingInterface>()
    for (const response of responses) {
      for (const listing of response.listings) unique.set(listing.id, listing)
    }

    listings.value = [...unique.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    first.value = 0
  } catch {
    if (requestId !== lastRequestId) return
    toast.add({
      severity: 'error',
      summary: 'Erro ao carregar anúncios',
      detail: 'Não foi possível carregar os anúncios.',
      life: 3000,
    })
  } finally {
    if (requestId === lastRequestId) loading.value = false
  }
}

async function fetchRecommendations(): Promise<void> {
  recommendationsLoading.value = true
  recommendationsFallback.value = false

  try {
    const { listings: recommendations, usedFallback } = await listingStore.actFindRecommendations()

    if (recommendations.length > 0) {
      recommendedListings.value = recommendations.slice(0, 4)
      recommendationsFallback.value = usedFallback ?? false
      return
    }
  } catch {
    recommendationsFallback.value = true
  }

  recommendationsFallback.value = true
  recommendedListings.value = [...listings.value]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 4)
}

let searchTimer: ReturnType<typeof setTimeout> | undefined

watch(search, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(fetchListings, SEARCH_DEBOUNCE_MS)
})

watch(onlyMine, (value) => {
  if (!value && statusFilter.value === 'INACTIVE') statusFilter.value = DEFAULT_STATUS
})

onMounted(async () => {
watch(
  [typeFilter, conditionFilter, statusFilter, onlyMine, selectedParentId, selectedChildId],
  () => {
    clearTimeout(searchTimer)
    fetchListings()
  },
)

onMounted(() => {
  fetchCategories()
  await fetchListings()
  await fetchRecommendations()
  recommendationsLoading.value = false
})

onBeforeUnmount(() => clearTimeout(searchTimer))

// ---- Detalhes ---------------------------------------------------------------

function openDetails(listing: ListingInterface): void {
  router.push({ name: 'client.listing.detail', params: { id: listing.id } })
}
</script>

<template>
  <section class="space-y-6">
    <header
      class="bg-white rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-slate-100"
    >
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-xl font-bold text-slate-900 tracking-tight">Explorar anúncios</h1>
          <p class="text-sm text-slate-500 mt-0.5">
            Encontre itens e doações publicados por outros estudantes.
          </p>
        </div>
        <Button
          v-if="userStore.user"
          label="Novo anúncio"
          icon="pi pi-plus"
          class="shrink-0"
          @click="router.push({ name: 'client.ads.create' })"
        />
      </div>
    </header>

    <div
      class="bg-white rounded-2xl p-4 sm:p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-slate-100 space-y-4"
    >
      <div class="flex flex-col gap-3 sm:flex-row">
        <IconField class="w-full">
          <InputIcon class="pi pi-search text-slate-400" />
          <InputText
            v-model="search"
            placeholder="Busque por título ou descrição"
            aria-label="Buscar anúncios"
            class="w-full rounded-xl bg-slate-50 border-none px-10 py-3 text-slate-700 focus:ring-2 focus:ring-slate-200"
          />
        </IconField>

        <ToggleButton
          v-if="userStore.user"
          v-model="onlyMine"
          on-label="Meus anúncios"
          off-label="Meus anúncios"
          on-icon="pi pi-user"
          off-icon="pi pi-user"
          aria-label="Mostrar somente os meus anúncios"
          class="h-12 shrink-0 rounded-xl"
        />
      </div>

      <nav aria-label="Categorias" class="space-y-2">
        <div class="flex gap-2 overflow-x-auto pb-1">
          <Button
            label="Todas"
            size="small"
            rounded
            :outlined="!!selectedParentId"
            class="shrink-0"
            :aria-pressed="!selectedParentId"
            @click="selectParent(null)"
          />
          <Button
            v-for="category in rootCategories"
            :key="category.id"
            :label="category.name"
            size="small"
            rounded
            :outlined="selectedParentId !== category.id"
            class="shrink-0"
            :aria-pressed="selectedParentId === category.id"
            @click="selectParent(category.id)"
          />
          <span
            v-if="categoriesLoading && !rootCategories.length"
            class="flex items-center gap-2 text-sm text-slate-400"
          >
            <i class="pi pi-spin pi-spinner" /> Carregando categorias...
          </span>
        </div>

        <div v-if="subCategories.length" class="flex gap-2 overflow-x-auto pb-1">
          <Button
            :label="`Tudo em ${selectedParent?.name}`"
            size="small"
            rounded
            severity="secondary"
            :outlined="!!selectedChildId"
            class="shrink-0"
            @click="selectChild(null)"
          />
          <Button
            v-for="category in subCategories"
            :key="category.id"
            :label="category.name"
            size="small"
            rounded
            severity="secondary"
            :outlined="selectedChildId !== category.id"
            class="shrink-0"
            @click="selectChild(category.id)"
          />
        </div>
      </nav>

      <div class="grid! grid-cols-1! gap-3 sm:grid-cols-2! lg:grid-cols-4!">
        <Select
          v-model="typeFilter"
          :options="typeOptions"
          option-label="label"
          option-value="value"
          placeholder="Todos os tipos"
          show-clear
          class="w-full rounded-xl bg-slate-50 border-none shadow-none"
        />
        <Select
          v-model="conditionFilter"
          :options="conditionOptions"
          option-label="label"
          option-value="value"
          placeholder="Qualquer condição"
          show-clear
          class="w-full rounded-xl bg-slate-50 border-none shadow-none"
        />
        <Select
          v-model="statusFilter"
          :options="statusOptions"
          option-label="label"
          option-value="value"
          class="w-full rounded-xl bg-slate-50 border-none shadow-none"
        />
        <Button
          label="Limpar filtros"
          icon="pi pi-filter-slash"
          severity="secondary"
          outlined
          class="w-full rounded-xl"
          :disabled="!hasActiveFilters"
          @click="clearFilters"
        />
      </div>
    </div>

    <section
      aria-labelledby="recommendations-title"
      class="bg-white rounded-2xl p-4 sm:p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-slate-100"
    >
      <div class="mb-5">
        <h2 id="recommendations-title" class="text-lg font-bold text-slate-900">
          Recomendados para você
        </h2>
        <p class="mt-0.5 text-sm text-slate-500">
          {{
            recommendationsFallback
              ? 'Exibindo os anúncios mais recentes.'
              : 'Sugestões selecionadas de acordo com o seu perfil.'
          }}
        </p>
      </div>

      <div
        v-if="recommendationsLoading"
        class="flex items-center justify-center gap-2 py-12 text-slate-500"
      >
        <i class="pi pi-spin pi-spinner text-2xl" />
        <span>Carregando recomendações...</span>
      </div>

      <div v-else-if="recommendedListings.length === 0" class="py-12 text-center text-slate-500">
        Nenhum anúncio disponível para recomendação.
      </div>

      <div v-else class="grid! grid-cols-1! gap-6 sm:grid-cols-2! lg:grid-cols-4!">
        <article
          v-for="ad in recommendedListings"
          :key="ad.id"
          role="button"
          tabindex="0"
          class="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white transition hover:shadow-md"
          @click="openDetails(ad)"
          @keydown.enter="openDetails(ad)"
          @keydown.space.prevent="openDetails(ad)"
        >
          <div class="relative h-48 overflow-hidden bg-slate-50 p-4">
            <img
              v-if="coverImage(ad)"
              :src="coverImage(ad)"
              :alt="ad.title"
              loading="lazy"
              class="h-full w-full object-cover rounded-xl transition duration-300 group-hover:scale-105"
            />
            <div v-else class="flex h-full w-full items-center justify-center text-slate-300">
              <i class="pi pi-image text-3xl" />
            </div>
          </div>

          <div class="flex flex-1 flex-col p-5">
            <h3 class="font-bold text-slate-900 text-lg tracking-tight line-clamp-1">
              {{ ad.title }}
            </h3>
            <p class="mt-1 font-semibold text-slate-700">{{ formatPrice(ad) }}</p>
            <div class="mt-2 flex flex-wrap gap-1.5">
              <Tag :value="typeLabel(ad.type)" severity="secondary" />
              <Tag :value="conditionLabel(ad.condition)" severity="secondary" />
            </div>
            <p v-if="ad.location" class="mt-3 line-clamp-1 text-xs font-medium text-slate-500">
              <i class="pi pi-map-marker mr-1 text-[10px]" />{{ ad.location }}
            </p>
            <div class="mt-auto pt-4">
              <div class="border-t border-slate-100 pt-4 flex items-center justify-between">
                <span class="line-clamp-1 text-xs font-bold text-slate-700">
                  {{ ad.seller.name }}
                </span>
                <span
                  class="ml-2 line-clamp-1 shrink-0 text-[10px] uppercase font-bold text-slate-400"
                >
                  {{ ad.category.name }}
                </span>
              </div>
            </div>
          </div>
        </article>
      </div>
    </section>

    <div
      class="bg-white rounded-2xl p-4 sm:p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-slate-100"
    >
      <DataView
        v-model:first="first"
        :value="listings"
        data-key="id"
        paginator
        :rows="PAGE_SIZE"
        layout="grid"
        :loading="loading"
      >
        <template #empty>
          <div class="py-12 text-center text-slate-500">
            <i class="pi pi-shopping-bag mb-3 text-2xl text-slate-400" aria-hidden="true" />
            <p>
              {{
                loading
                  ? 'Carregando anúncios...'
                  : hasActiveFilters
                    ? 'Nenhum anúncio encontrado para esses filtros.'
                    : 'Nenhum anúncio disponível no momento.'
              }}
            </p>
          </div>
        </template>

        <template #grid="{ items }">
          <div class="grid! grid-cols-1! gap-6 sm:grid-cols-2! lg:grid-cols-3! 2xl:grid-cols-4!">
            <article
              v-for="ad in items as ListingInterface[]"
              :key="ad.id"
              role="button"
              tabindex="0"
              class="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white transition hover:shadow-md"
              @click="openDetails(ad)"
              @keydown.enter="openDetails(ad)"
              @keydown.space.prevent="openDetails(ad)"
            >
              <div class="relative h-48 overflow-hidden bg-slate-50 p-4">
                <img
                  v-if="coverImage(ad)"
                  :src="coverImage(ad)"
                  :alt="ad.title"
                  loading="lazy"
                  class="h-full w-full object-cover rounded-xl transition duration-300 group-hover:scale-105"
                />
                <div v-else class="flex h-full w-full items-center justify-center text-slate-300">
                  <i class="pi pi-image text-3xl" />
                </div>
                <Tag
                  v-if="ad.status !== DEFAULT_STATUS"
                  :value="statusMeta(ad.status).label"
                  :severity="statusMeta(ad.status).severity"
                  class="absolute left-6 top-6"
                />
              </div>

              <div class="flex flex-1 flex-col p-5">
                <h2 class="font-bold text-slate-900 text-lg tracking-tight line-clamp-1">
                  {{ ad.title }}
                </h2>

                <p class="mt-1 font-semibold text-slate-700">{{ formatPrice(ad) }}</p>

                <div class="mt-2 flex flex-wrap gap-1.5">
                  <Tag :value="typeLabel(ad.type)" severity="secondary" />
                  <Tag :value="conditionLabel(ad.condition)" severity="secondary" />
                </div>

                <p v-if="ad.location" class="mt-3 line-clamp-1 text-xs font-medium text-slate-500">
                  <i class="pi pi-map-marker mr-1 text-[10px]" />{{ ad.location }}
                </p>

                <div class="mt-auto pt-4">
                  <div class="border-t border-slate-100 pt-4 flex items-center justify-between">
                    <span class="line-clamp-1 text-xs font-bold text-slate-700">
                      {{ ad.seller.name }}
                    </span>
                    <span
                      class="ml-2 line-clamp-1 shrink-0 text-[10px] uppercase font-bold text-slate-400"
                    >
                      {{ ad.category.name }}
                    </span>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </template>
      </DataView>
    </div>
  </section>
</template>
