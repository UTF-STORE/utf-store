<script setup lang="ts">
defineOptions({ name: 'PrivateAds' })

import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import { useToast } from 'primevue/usetoast'
import DataView from 'primevue/dataview'
import InputText from 'primevue/inputtext'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import Select from 'primevue/select'
import Button from 'primevue/button'

import { useListingStore } from '@/stores/listing'
import type ListingInterface from '@/domain/listing/types/ListingInterface'

const toast = useToast()
const listingStore = useListingStore()
const router = useRouter()

const listings = ref<ListingInterface[]>([])
const loading = ref(false)

const search = ref('')
const statusFilter = ref<string | null>(null)
const categoryFilter = ref<string | null>(null)

const categoryOptions = computed(() => {
  const map = new Map<string, string>()
  for (const listing of listings.value) map.set(listing.categoryId, listing.category.name)
  return [...map].map(([value, label]) => ({ value, label }))
})

const filteredListings = computed(() => {
  const term = search.value.trim().toLowerCase()

  return listings.value.filter((listing) => {
    const matchesTerm =
      !term ||
      listing.title.toLowerCase().includes(term) ||
      (listing.description?.toLowerCase().includes(term) ?? false) ||
      (listing.location?.toLowerCase().includes(term) ?? false) ||
      listing.seller.name.toLowerCase().includes(term) ||
      listing.category.name.toLowerCase().includes(term)
    const matchesStatus = !statusFilter.value || listing.status === statusFilter.value
    const matchesCategory = !categoryFilter.value || listing.categoryId === categoryFilter.value

    return matchesTerm && matchesStatus && matchesCategory
  })
})

const currencyFormatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
function formatPrice(value: string | number): string {
  return currencyFormatter.format(Number(value))
}

const dateFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' })
function formatDate(value: string): string {
  return dateFormatter.format(new Date(value))
}

function coverImage(listing: ListingInterface): string | undefined {
  return listing.images[0]?.url
}

function openDetails(listing: ListingInterface): void {
  router.push({ name: 'admin.ads.detail', params: { id: listing.id } })
}

async function fetchListings(): Promise<void> {
  loading.value = true
  try {
    const { listings: data } = await listingStore.actFindAllListings()
    listings.value = data
  } catch {
    toast.add({
      severity: 'error',
      summary: 'Erro ao carregar anúncios',
      detail: 'Não foi possível carregar a lista de anúncios.',
      life: 3000,
    })
  } finally {
    loading.value = false
  }
}

fetchListings()
</script>

<template>
  <section class="space-y-6">
    <header
      class="flex items-center justify-between bg-white rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-slate-100"
    >
      <h1 class="text-xl font-bold text-slate-900 tracking-tight">Anúncios</h1>
      <router-link :to="{ name: 'admin.ads.create' }">
        <Button label="Novo Anúncio" icon="pi pi-plus" severity="primary" class="rounded-xl" />
      </router-link>
    </header>

    <div
      class="bg-white rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)] border border-slate-100"
    >
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center mb-6">
        <IconField class="w-full">
          <InputIcon class="pi pi-search text-slate-400" />
          <InputText
            v-model="search"
            placeholder="Pesquise aqui"
            class="w-full rounded-xl bg-slate-50 border-none px-10 py-3 text-slate-700 focus:ring-2 focus:ring-slate-200"
          />
        </IconField>

        <Select
          v-model="categoryFilter"
          :options="categoryOptions"
          option-label="label"
          option-value="value"
          placeholder="Todas as categorias"
          show-clear
          class="w-full rounded-xl bg-slate-50 border-none shadow-none"
        />
      </div>

      <DataView
        :value="filteredListings"
        data-key="id"
        paginator
        :rows="9"
        layout="grid"
        :loading="loading"
      >
        <template #empty>
          <div class="py-12 text-center text-slate-500">
            {{ loading ? 'Carregando anúncios...' : 'Nenhum anúncio encontrado.' }}
          </div>
        </template>

        <template #grid="{ items }">
          <div class="grid! grid-cols-1! gap-6 sm:grid-cols-2! lg:grid-cols-3!">
            <article
              v-for="ad in items as ListingInterface[]"
              :key="ad.id"
              role="button"
              tabindex="0"
              class="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white transition"
              @click="openDetails(ad)"
              @keydown.enter="openDetails(ad)"
              @keydown.space.prevent="openDetails(ad)"
            >
              <div class="relative h-48 overflow-hidden bg-slate-50 p-4">
                <img
                  v-if="coverImage(ad)"
                  :src="coverImage(ad)"
                  :alt="ad.title"
                  class="h-full w-full object-cover rounded-xl transition duration-300 group-hover:scale-105"
                />
                <div v-else class="flex h-full w-full items-center justify-center text-slate-300">
                  <i class="pi pi-image text-3xl" />
                </div>
              </div>

              <div class="flex flex-1 flex-col p-5">
                <h2
                  class="font-bold text-slate-900 text-lg tracking-tight line-clamp-1"
                  v-tooltip.top="{ value: ad.title, class: 'w-full!  max-w-lg' }"
                >
                  {{ ad.title }}
                </h2>

                <p
                  v-if="ad.description"
                  class="mt-1 line-clamp-1 text-sm text-slate-500"
                  v-tooltip.top="{ value: ad.description, class: 'w-full!  max-w-lg' }"
                >
                  {{ ad.description }}
                </p>

                <p
                  class="mt-1 line-clamp-1 font-semibold text-slate-700"
                  v-tooltip.top="formatPrice(ad.price)"
                >
                  {{ formatPrice(ad.price) }}
                </p>

                <p
                  v-if="ad.location"
                  class="mt-2 line-clamp-1 text-xs font-medium text-slate-500"
                  v-tooltip.top="{ value: ad.location, class: 'w-full! max-w-lg' }"
                >
                  <i class="pi pi-map-marker mr-1 text-[10px]" />{{ ad.location }}
                </p>

                <p
                  class="mt-1 line-clamp-1 text-xs font-medium text-slate-400"
                  v-tooltip.top="`Publicado em ${formatDate(ad.createdAt)}`"
                >
                  <i class="pi pi-calendar mr-1 text-[10px]" />{{ formatDate(ad.createdAt) }}
                </p>

                <div class="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <div class="flex min-w-0 flex-col gap-0.5">
                    <span
                      class="line-clamp-1 text-xs font-bold text-slate-700"
                      v-tooltip.top="ad.seller.name"
                    >
                      {{ ad.seller.name }}
                    </span>
                    <span
                      class="line-clamp-1 text-[10px] uppercase font-bold text-slate-400"
                      v-tooltip.top="ad.category.name"
                    >
                      {{ ad.category.name }}
                    </span>
                  </div>
                  <div class="flex shrink-0 items-center gap-2">
                    <span class="text-[10px] font-semibold text-slate-400 flex items-center gap-1">
                      <i class="pi pi-eye text-[10px]" /> {{ ad.viewsCount }}
                    </span>
                    <i class="pi pi-external-link text-slate-400 ml-2" />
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
