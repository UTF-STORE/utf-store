import type { AxiosPromise } from 'axios'
import BaseRepository from '@/domain/base/BaseRepository'
import ListingModel from '@/domain/listing/ListingModel'
import type ListingFindAllResInterface from '@/domain/listing/types/res/ListingFindAllResInterface'
import type ListingFindAllReqInterface from '@/domain/listing/types/req/ListingFindAllReqInterface'
import type ListingFindOneResInterface from '@/domain/listing/types/res/ListingFindOneResInterface'

export default class ListingRepository extends BaseRepository {
  protected _model = new ListingModel()

  findAll(): AxiosPromise<ListingFindAllResInterface> {
    return this._httpClient.getBackClient().get(`/${this._model.name}/admin`)
  }

  findPublic(params: ListingFindAllReqInterface): AxiosPromise<ListingFindAllResInterface> {
    return this._httpClient.getBackClient().get(`/${this._model.name}`, { params })
  }

  findRecommendations(): AxiosPromise<ListingFindAllResInterface> {
    return this._httpClient.getBackClient().get('/recommendations/listings')
  }

  findOne(id: string): AxiosPromise<ListingFindOneResInterface> {
    return this._httpClient.getBackClient().get(`/${this._model.name}/${id}`)
  }

  findCategories(): AxiosPromise {
    return this._httpClient.getBackClient().get('/categories')
  }

  create(payload: Record<string, unknown>): AxiosPromise {
    return this._httpClient.getBackClient().post(`/${this._model.name}`, payload)
  }

  patch(id: string, payload: Record<string, unknown>): AxiosPromise {
    return this._httpClient.getBackClient().patch(`/${this._model.name}/${id}`, payload)
  }

  addImage(
    listingId: string,
    image: File,
    options: { isCover: boolean; position: number },
  ): AxiosPromise {
    const formData = new FormData()
    formData.append('image', image)
    formData.append('isCover', String(options.isCover))
    formData.append('position', String(options.position))

    return this._httpClient
      .getBackClient()
      .post(`/${this._model.name}/${listingId}/images`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
  }

  delete(id: string): AxiosPromise {
    return this._httpClient.getBackClient().delete(`/${this._model.name}/${id}`)
  }
}
